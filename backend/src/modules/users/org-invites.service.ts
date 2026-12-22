import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../tenant/context.service';
import { MailService } from '../../shared/mail/mail.service';
import { CreateOrgInviteDto } from './dto/create-org-invite.dto';
import { assertCanAssignRole } from '../../common/auth/role-hierarchy';
import { assertTenantOrgRole } from '../../common/auth/user-kind';
import { assertCanAddMember, withOrgSeatLock } from './org-seats';
import { buildInviteUrl, inviteExpiryDate } from './invite-url';
import { AuditLogService } from '../audit-log/audit-log.service';
import { listAccessibleCompanies } from '../companies/company-access';

@Injectable()
export class OrgInvitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: ContextService,
    private readonly mail: MailService,
    private readonly auditLog: AuditLogService,
  ) {}

  private getCurrentOrgId(): string {
    const ctx = this.context.getCurrent();
    if (!ctx?.organizationId) {
      throw new ForbiddenException();
    }
    return ctx.organizationId;
  }

  private getActorRoleSlug(): string {
    const ctx = this.context.getCurrent();
    if (!ctx?.orgRole) {
      throw new ForbiddenException();
    }
    return ctx.orgRole;
  }

  async create(dto: CreateOrgInviteDto, invitedById: string) {
    const organizationId = this.getCurrentOrgId();
    const actorSlug = this.getActorRoleSlug();
    const email = dto.email.trim().toLowerCase();

    const role = await this.resolveRole(dto);
    assertTenantOrgRole(role);
    assertCanAssignRole(actorSlug, role.slug);

    const existingMember = await this.prisma.userOrganization.findFirst({
      where: {
        organizationId,
        isActive: true,
        user: { email, kind: 'tenant' },
      },
    });
    if (existingMember) {
      throw new ConflictException('USER.ALREADY_IN_ORG');
    }

    const pending = await this.prisma.invite.findFirst({
      where: {
        organizationId,
        email,
        used: false,
        expiresAt: { gt: new Date() },
      },
    });
    if (pending) {
      throw new ConflictException('USER.INVITE_ALREADY_PENDING');
    }

    const companyIds = await this.resolveInviteCompanyIds(
      dto.companyIds,
      role.slug,
    );

    const invite = await withOrgSeatLock(
      this.prisma,
      organizationId,
      async (tx) => {
        await assertCanAddMember(tx, organizationId, {
          includePendingInvites: true,
        });
        return tx.invite.create({
          data: {
            code: crypto.randomUUID(),
            email,
            organizationId,
            roleId: role.id,
            invitedById,
            expiresAt: inviteExpiryDate(),
            companyIds,
          },
          include: { organization: true, role: true },
        });
      },
    );

    await this.auditLog
      .log({
        organizationId,
        userId: invitedById,
        action: 'CREATE',
        entity: 'Invite',
        entityId: invite.id,
        metadata: { email },
      })
      .catch(() => {});

    return this.toInviteResponse(invite, 'USER.INVITE_CREATED');
  }

  async findAll(page = 1, limit = 20) {
    const organizationId = this.getCurrentOrgId();
    const skip = (page - 1) * limit;
    const where = { organizationId, used: false };

    const [rows, total] = await Promise.all([
      this.prisma.invite.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          role: { select: { id: true, name: true, slug: true } },
        },
      }),
      this.prisma.invite.count({ where }),
    ]);

    return {
      data: rows.map((invite) => ({
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt,
        createdAt: invite.createdAt,
        expired: invite.expiresAt <= new Date(),
        inviteUrl: buildInviteUrl(invite.code),
      })),
      total,
      page,
      limit,
    };
  }

  async resend(id: string) {
    const invite = await this.requireOrgInvite(id);
    this.assertCanManageInviteRole(invite.role.slug);

    if (invite.used) {
      throw new BadRequestException('AUTH.INVITE_ALREADY_USED');
    }

    const updated = await this.prisma.invite.update({
      where: { id: invite.id },
      data: { expiresAt: inviteExpiryDate() },
      include: { organization: true, role: true },
    });

    await this.auditLog
      .log({
        organizationId: invite.organizationId,
        action: 'RESEND',
        entity: 'Invite',
        entityId: invite.id,
        metadata: { email: invite.email },
      })
      .catch(() => {});

    return this.toInviteResponse(updated, 'USER.INVITE_RESENT');
  }

  async revoke(id: string) {
    const invite = await this.requireOrgInvite(id);
    this.assertCanManageInviteRole(invite.role.slug);

    if (invite.used) {
      throw new BadRequestException('AUTH.INVITE_ALREADY_USED');
    }

    await this.prisma.invite.delete({ where: { id: invite.id } });
    await this.auditLog
      .log({
        organizationId: invite.organizationId,
        action: 'REVOKE',
        entity: 'Invite',
        entityId: invite.id,
        metadata: { email: invite.email },
      })
      .catch(() => {});
    return { data: { id: invite.id }, message: 'USER.INVITE_REVOKED' };
  }

  private async resolveInviteCompanyIds(
    companyIds: string[] | undefined,
    roleSlug: string,
  ): Promise<string[]> {
    if (roleSlug === 'executive') return [];
    const ctx = this.context.getCurrent();
    if (!ctx?.organizationId || !ctx.userId) {
      throw new ForbiddenException();
    }
    const accessible = await listAccessibleCompanies(this.prisma, {
      userId: ctx.userId,
      organizationId: ctx.organizationId,
      orgRole: ctx.orgRole,
    });
    const accessibleIds = new Set(accessible.map((company) => company.id));
    if (!companyIds || companyIds.length === 0) {
      return [...accessibleIds];
    }
    const uniqueIds = [...new Set(companyIds)];
    if (uniqueIds.some((id) => !accessibleIds.has(id))) {
      throw new ForbiddenException('COMPANY.ACCESS_DENIED');
    }
    return uniqueIds;
  }

  private async resolveRole(dto: CreateOrgInviteDto) {
    if (dto.roleId) {
      const role = await this.prisma.role.findUnique({
        where: { id: dto.roleId },
      });
      if (!role) throw new NotFoundException('USER.ROLE_NOT_FOUND');
      return role;
    }
    if (dto.roleSlug) {
      const role = await this.prisma.role.findUnique({
        where: { slug: dto.roleSlug },
      });
      if (!role) throw new NotFoundException('USER.ROLE_NOT_FOUND');
      return role;
    }
    throw new BadRequestException('USER.ROLE_NOT_FOUND');
  }

  private async requireOrgInvite(id: string) {
    const organizationId = this.getCurrentOrgId();
    const invite = await this.prisma.invite.findUnique({
      where: { id },
      include: { role: true, organization: true },
    });
    if (!invite || invite.organizationId !== organizationId) {
      throw new NotFoundException('ADMIN.INVITE_NOT_FOUND');
    }
    return invite;
  }

  private assertCanManageInviteRole(roleSlug: string) {
    assertCanAssignRole(this.getActorRoleSlug(), roleSlug);
  }

  private async toInviteResponse(
    invite: {
      id: string;
      code: string;
      email: string;
      expiresAt: Date;
      organization: { name: string };
      role: { id: string; name: string; slug: string };
    },
    fallbackMessage: string,
  ) {
    const inviteUrl = buildInviteUrl(invite.code);
    const emailSent = await this.mail.sendInviteEmail({
      to: invite.email,
      organizationName: invite.organization.name,
      roleName: invite.role.name,
      inviteUrl,
      expiresAt: invite.expiresAt,
    });

    return {
      data: {
        id: invite.id,
        email: invite.email,
        role: {
          id: invite.role.id,
          name: invite.role.name,
          slug: invite.role.slug,
        },
        expiresAt: invite.expiresAt,
        emailSent,
        inviteUrl,
      },
      message: emailSent ? 'USER.INVITE_CREATED_EMAILED' : fallbackMessage,
    };
  }
}
