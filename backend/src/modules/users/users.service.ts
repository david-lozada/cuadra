import {
  Injectable,
  ConflictException,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../tenant/context.service';
import { UserRepository } from './repository/user.repository';
import { UserFactory } from './user.factory';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserEntity } from './entities/user.entity';
import { assertCanAssignRole } from '../../common/auth/role-hierarchy';
import {
  TENANT_SYSTEM_ROLE_SLUG,
  assertNotPlatformUser,
  assertTenantOrgRole,
} from '../../common/auth/user-kind';
import { assertCanAddMember, withOrgSeatLock } from './org-seats';
import { AuditLogService } from '../audit-log/audit-log.service';
import { AssignUserCompaniesDto } from '../companies/dto/assign-company-users.dto';
import { CompaniesService } from '../companies/companies.service';

type SafeUser = Omit<UserEntity, 'password'> & {
  companies?: Array<{ id: string; name: string }>;
};

function stripPassword(user: UserEntity | SafeUser): SafeUser {
  if ('password' in user) {
    const { password: _, ...safe } = user;
    return safe;
  }
  return user;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly userFactory: UserFactory,
    private readonly prisma: PrismaService,
    private readonly context: ContextService,
    private readonly auditLog: AuditLogService,
    private readonly companies: CompaniesService,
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

  private getActorId(): string | undefined {
    return this.context.getCurrent()?.userId;
  }

  async create(
    dto: CreateUserDto,
  ): Promise<{ data: SafeUser; message: string }> {
    const organizationId = this.getCurrentOrgId();
    const actorSlug = this.getActorRoleSlug();

    const targetRole = await this.prisma.role.findUnique({
      where: { id: dto.idRole },
    });
    if (!targetRole) {
      throw new NotFoundException('USER.ROLE_NOT_FOUND');
    }
    assertTenantOrgRole(targetRole);
    assertCanAssignRole(actorSlug, targetRole.slug);

    const existing = await this.findIdentityMatch(dto.userName, dto.email);
    if (existing) {
      return this.restoreOrgUser(existing, dto, organizationId);
    }

    const willBeActive = dto.isActive ?? true;
    const memberSystemRole = await this.requireTenantSystemRole();
    const userData = await this.userFactory.createFromDto(dto);

    const user = await withOrgSeatLock(
      this.prisma,
      organizationId,
      async (tx) => {
        if (willBeActive) {
          await assertCanAddMember(tx, organizationId, {
            includePendingInvites: true,
          });
        }
        const created = await tx.user.create({
          data: {
            firstName: userData.firstName,
            lastName: userData.lastName,
            userName: userData.userName,
            password: userData.password,
            email: userData.email,
            idRole: memberSystemRole.id,
            kind: 'tenant',
            isActive: willBeActive,
            mustChangePassword: true,
          },
        });
        await tx.userOrganization.create({
          data: {
            userId: created.id,
            organizationId,
            roleId: dto.idRole,
            isActive: willBeActive,
          },
        });
        return created;
      },
    );

    await this.syncUserCompanies(
      user.id,
      organizationId,
      targetRole.slug,
      dto.companyIds,
    );
    await this.auditLog
      .log({
        organizationId,
        userId: this.getActorId(),
        action: 'CREATE',
        entity: 'User',
        entityId: user.id,
        metadata: { email: dto.email, role: targetRole.slug },
      })
      .catch(() => {});

    return {
      data: {
        ...stripPassword(user),
        idRole: targetRole.id,
        role: {
          id: targetRole.id,
          name: targetRole.name,
          slug: targetRole.slug,
        },
      },
      message: 'USER.CREATED',
    };
  }

  private async requireTenantSystemRole() {
    const memberSystemRole = await this.prisma.role.findFirst({
      where: { slug: TENANT_SYSTEM_ROLE_SLUG },
    });
    if (!memberSystemRole) {
      throw new NotFoundException('USER.ROLE_NOT_FOUND');
    }
    return memberSystemRole;
  }

  private async findIdentityMatch(userName: string, email: string) {
    const byName = await this.userRepository.findByUserName(userName);
    const byEmail = await this.userRepository.findByEmail(email);
    if (byName && byEmail && byName.id !== byEmail.id) {
      throw new ConflictException('USER.IDENTITY_CONFLICT');
    }
    return byName ?? byEmail;
  }

  private async restoreOrgUser(
    existing: UserEntity,
    dto: CreateUserDto,
    organizationId: string,
  ): Promise<{ data: SafeUser; message: string }> {
    assertNotPlatformUser(existing);

    const membership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: { userId: existing.id, organizationId },
      },
    });

    const membershipActive = membership?.isActive !== false;
    if (membership && membershipActive && existing.isActive) {
      throw new ConflictException('USER.ALREADY_IN_ORG');
    }

    if (!membership) {
      throw new ConflictException('USER.ACCOUNT_EXISTS_USE_INVITE');
    }

    const willBeActive = dto.isActive ?? true;
    await withOrgSeatLock(this.prisma, organizationId, async (tx) => {
      if (willBeActive && (!membershipActive || !existing.isActive)) {
        await assertCanAddMember(tx, organizationId, {
          includePendingInvites: true,
        });
      }

      if (!existing.isActive && willBeActive) {
        await tx.user.update({
          where: { id: existing.id },
          data: {
            isActive: true,
            deletedAt: null,
            currentOrganizationId:
              existing.currentOrganizationId ?? organizationId,
          },
        });
      }

      await tx.userOrganization.update({
        where: {
          userId_organizationId: { userId: existing.id, organizationId },
        },
        data: { roleId: dto.idRole, isActive: willBeActive },
      });
    });

    const restoredRole = await this.prisma.role.findUnique({
      where: { id: dto.idRole },
    });
    await this.syncUserCompanies(
      existing.id,
      organizationId,
      restoredRole?.slug ?? 'employee',
      dto.companyIds,
    );

    const restored = await this.findById(existing.id);
    await this.auditLog
      .log({
        organizationId,
        userId: this.getActorId(),
        action: 'REACTIVATE',
        entity: 'User',
        entityId: existing.id,
      })
      .catch(() => {});
    return { data: restored, message: 'USER.CREATED' };
  }

  async findAll(page = 1, limit = 20) {
    const organizationId = this.getCurrentOrgId();
    const skip = (page - 1) * limit;
    const where = { organizationId, user: { kind: 'tenant' as const } };

    const [memberships, total] = await Promise.all([
      this.prisma.userOrganization.findMany({
        where,
        skip,
        take: limit,
        orderBy: { user: { updatedAt: 'desc' } },
        include: {
          user: { include: { role: true } },
          role: true,
        },
      }),
      this.prisma.userOrganization.count({ where }),
    ]);

    const companiesByUser = await this.loadCompaniesByUser(
      memberships.map((m: { user: UserEntity }) => m.user.id),
      organizationId,
    );

    const data = memberships.map(
      (m: {
        user: UserEntity;
        roleId: string;
        isActive: boolean;
        role: { id: string; name: string; slug: string };
      }) => ({
        ...stripPassword(m.user),
        isActive: m.isActive,
        idRole: m.roleId,
        role: {
          id: m.role.id,
          name: m.role.name,
          slug: m.role.slug,
        },
        companies: companiesByUser.get(m.user.id) ?? [],
      }),
    );
    return { data, total, page, limit };
  }

  async findById(id: string): Promise<SafeUser> {
    const organizationId = this.getCurrentOrgId();

    const membership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: { userId: id, organizationId },
      },
      include: {
        user: { include: { role: true } },
        role: true,
      },
    });

    if (!membership) {
      throw new NotFoundException('USER.NOT_FOUND');
    }

    const companiesByUser = await this.loadCompaniesByUser(
      [id],
      organizationId,
    );

    return {
      ...stripPassword(membership.user),
      isActive: membership.isActive,
      idRole: membership.roleId,
      role: {
        id: membership.role.id,
        name: membership.role.name,
        slug: membership.role.slug,
      },
      companies: companiesByUser.get(id) ?? [],
    };
  }

  async update(
    id: string,
    dto: UpdateUserDto,
    actorId: string,
  ): Promise<{ data: SafeUser; message: string }> {
    const organizationId = this.getCurrentOrgId();
    const actorSlug = this.getActorRoleSlug();

    const membership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: { userId: id, organizationId },
      },
      include: { role: true, user: { select: { isActive: true } } },
    });
    if (!membership) {
      throw new NotFoundException('USER.NOT_FOUND');
    }

    assertCanAssignRole(actorSlug, membership.role.slug);

    let nextRoleSlug = membership.role.slug;
    if (dto.idRole !== undefined) {
      const targetRole = await this.prisma.role.findUnique({
        where: { id: dto.idRole },
      });
      if (!targetRole) {
        throw new NotFoundException('USER.ROLE_NOT_FOUND');
      }
      assertTenantOrgRole(targetRole);
      assertCanAssignRole(actorSlug, targetRole.slug);
      nextRoleSlug = targetRole.slug;
    }

    const membershipActive = membership.isActive !== false;
    const demoting =
      dto.idRole !== undefined &&
      membership.role.slug === 'executive' &&
      nextRoleSlug !== 'executive';
    const deactivating = dto.isActive === false && membershipActive;
    const reactivating = dto.isActive === true && !membershipActive;

    if (actorId === id && (demoting || deactivating)) {
      throw new ForbiddenException('USER.SELF_LOCKOUT');
    }

    if (
      membership.role.slug === 'executive' &&
      membershipActive &&
      (demoting || deactivating)
    ) {
      await this.assertNotLastActiveExecutive(organizationId);
    }

    if (reactivating) {
      await withOrgSeatLock(this.prisma, organizationId, async (tx) => {
        await assertCanAddMember(tx, organizationId, {
          includePendingInvites: true,
        });
        await tx.userOrganization.update({
          where: {
            userId_organizationId: { userId: id, organizationId },
          },
          data: { isActive: true },
        });
      });
    } else if (deactivating) {
      await this.prisma.userOrganization.update({
        where: {
          userId_organizationId: { userId: id, organizationId },
        },
        data: { isActive: false },
      });
    }

    if (dto.idRole !== undefined) {
      await this.prisma.userOrganization.update({
        where: {
          userId_organizationId: { userId: id, organizationId },
        },
        data: { roleId: dto.idRole },
      });
    }

    let hashedPassword: string | undefined;
    if (dto.password) {
      if (dto.password.length < 5 || dto.password.length > 25) {
        throw new BadRequestException('USER.PASSWORD_INVALID');
      }
      const salt = await bcrypt.genSalt(12);
      hashedPassword = await bcrypt.hash(dto.password, salt);
    }

    // Org-level edits must never overwrite User.idRole or global User.isActive.
    await this.userRepository.update(id, {
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email,
      password: hashedPassword,
    });
    if (dto.companyIds !== undefined) {
      await this.syncUserCompanies(
        id,
        organizationId,
        nextRoleSlug,
        dto.companyIds,
      );
    } else if (
      dto.idRole !== undefined &&
      membership.role.slug !== 'executive' &&
      nextRoleSlug === 'executive'
    ) {
      await this.assignDefaultCompanies(id, organizationId);
    }
    const updated = await this.findById(id);
    await this.auditLog
      .log({
        organizationId,
        userId: actorId,
        action: deactivating
          ? 'DEACTIVATE'
          : reactivating
            ? 'REACTIVATE'
            : 'UPDATE',
        entity: 'User',
        entityId: id,
      })
      .catch(() => {});
    return { data: updated, message: 'USER.UPDATED' };
  }

  async delete(
    id: string,
    actorId: string,
  ): Promise<{ data: SafeUser; message: string }> {
    const organizationId = this.getCurrentOrgId();
    const actorSlug = this.getActorRoleSlug();

    if (actorId === id) {
      throw new ForbiddenException('USER.SELF_LOCKOUT');
    }

    const membership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: { userId: id, organizationId },
      },
      include: { role: true, user: true },
    });
    if (!membership) {
      throw new NotFoundException('USER.NOT_FOUND');
    }

    assertCanAssignRole(actorSlug, membership.role.slug);

    if (
      membership.role.slug === 'executive' &&
      membership.isActive !== false &&
      membership.user.isActive
    ) {
      await this.assertNotLastActiveExecutive(organizationId);
    }

    const user = await this.findById(id);

    await this.prisma.userCompany.deleteMany({
      where: {
        userId: id,
        company: { organizationId },
      },
    });
    await this.prisma.userOrganization.delete({
      where: {
        userId_organizationId: { userId: id, organizationId },
      },
    });

    if (user.currentOrganizationId === organizationId) {
      await this.prisma.user.update({
        where: { id },
        data: { currentOrganizationId: null },
      });
    }

    await this.auditLog
      .log({
        organizationId,
        userId: actorId,
        action: 'REMOVE',
        entity: 'User',
        entityId: id,
      })
      .catch(() => {});

    return { data: stripPassword(user), message: 'USER.DELETED' };
  }

  listUserCompanies(userId: string) {
    return this.companies.listUserCompanies(userId);
  }

  setUserCompanies(userId: string, dto: AssignUserCompaniesDto) {
    return this.companies.setUserCompanies(userId, dto);
  }

  private async syncUserCompanies(
    userId: string,
    organizationId: string,
    targetRoleSlug: string,
    companyIds?: string[],
  ) {
    if (targetRoleSlug === 'executive') {
      await this.assignDefaultCompanies(userId, organizationId);
      return;
    }
    if (companyIds !== undefined) {
      await this.companies.setUserCompanies(userId, { companyIds });
      return;
    }
    await this.assignDefaultCompanies(userId, organizationId);
  }

  private async loadCompaniesByUser(userIds: string[], organizationId: string) {
    const map = new Map<string, Array<{ id: string; name: string }>>();
    if (userIds.length === 0) return map;
    const rows = await this.prisma.userCompany.findMany({
      where: {
        userId: { in: userIds },
        company: { organizationId, deletedAt: null },
      },
      include: { company: { select: { id: true, name: true } } },
    });
    for (const row of rows) {
      const current = map.get(row.userId) ?? [];
      current.push({ id: row.company.id, name: row.company.name });
      map.set(row.userId, current);
    }
    return map;
  }

  private async assignDefaultCompanies(userId: string, organizationId: string) {
    const companies = await this.prisma.company.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });
    if (companies.length === 0) return;

    for (const [index, company] of companies.entries()) {
      await this.prisma.userCompany.upsert({
        where: {
          userId_companyId: { userId, companyId: company.id },
        },
        create: {
          userId,
          companyId: company.id,
          isDefault: index === 0,
        },
        update: {},
      });
    }
  }

  private async assertNotLastActiveExecutive(
    organizationId: string,
  ): Promise<void> {
    const activeExecutives = await this.prisma.userOrganization.count({
      where: {
        organizationId,
        isActive: true,
        role: { slug: 'executive' },
        user: { isActive: true, kind: 'tenant' },
      },
    });
    if (activeExecutives <= 1) {
      throw new ForbiddenException('USER.LAST_EXECUTIVE');
    }
  }
}
