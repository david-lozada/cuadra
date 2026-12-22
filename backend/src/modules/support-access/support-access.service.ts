import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { GrantSupportAccessDto } from './dto/grant-support-access.dto';
import { StartImpersonationDto } from './dto/start-impersonation.dto';
import {
  IMPERSONATION_MAX_MS,
  PLATFORM_ROLES,
  SUPPORT_ACCESS_DURATION_MS,
} from './support-access.constants';

type Actor = {
  id: string;
  role?: string;
  orgId?: string;
  impersonationSessionId?: string;
  impersonatedBy?: string;
};

@Injectable()
export class SupportAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async getStatus(actor: Actor) {
    const organizationId = this.requireOrg(actor);
    const now = new Date();
    const grant = await this.findActiveGrant(actor.id, organizationId, now);
    const history = await this.prisma.supportImpersonationSession.findMany({
      where: { targetUserId: actor.id, organizationId },
      orderBy: { startedAt: 'desc' },
      take: 10,
      include: {
        adminUser: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    return {
      data: {
        active: Boolean(grant),
        expiresAt: grant?.expiresAt ?? null,
        grantId: grant?.id ?? null,
        history: history.map((session) => ({
          id: session.id,
          startedAt: session.startedAt,
          endedAt: session.endedAt,
          expiresAt: session.expiresAt,
          reason: session.reason,
          admin: {
            id: session.adminUser.id,
            name: `${session.adminUser.firstName} ${session.adminUser.lastName}`.trim(),
            email: session.adminUser.email,
          },
        })),
      },
    };
  }

  async grant(actor: Actor, dto: GrantSupportAccessDto) {
    this.assertNotImpersonating(actor);
    const organizationId = this.requireOrg(actor);
    const durationMs = SUPPORT_ACCESS_DURATION_MS[dto.duration];
    if (!durationMs) {
      throw new BadRequestException('SUPPORT_ACCESS.INVALID_DURATION');
    }

    const membership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: {
          userId: actor.id,
          organizationId,
        },
      },
    });
    if (!membership) {
      throw new ForbiddenException('AUTH.NOT_ORG_MEMBER');
    }

    const now = new Date();
    await this.revokeActiveGrants(actor.id, organizationId, now);

    const grant = await this.prisma.supportAccessGrant.create({
      data: {
        userId: actor.id,
        organizationId,
        grantedByUserId: actor.id,
        expiresAt: new Date(now.getTime() + durationMs),
      },
    });

    return {
      data: {
        active: true,
        grantId: grant.id,
        expiresAt: grant.expiresAt,
      },
      message: 'SUPPORT_ACCESS.GRANTED',
    };
  }

  async revoke(actor: Actor) {
    this.assertNotImpersonating(actor);
    const organizationId = this.requireOrg(actor);
    const now = new Date();
    await this.revokeActiveGrants(actor.id, organizationId, now);
    return {
      data: { active: false, expiresAt: null },
      message: 'SUPPORT_ACCESS.REVOKED',
    };
  }

  async listActiveGrants() {
    const now = new Date();
    const grants = await this.prisma.supportAccessGrant.findMany({
      where: {
        revokedAt: null,
        expiresAt: { gt: now },
      },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        organization: { select: { id: true, name: true } },
      },
      orderBy: { expiresAt: 'asc' },
    });

    return {
      data: grants.map((grant) => ({
        grantId: grant.id,
        userId: grant.userId,
        organizationId: grant.organizationId,
        expiresAt: grant.expiresAt,
        userName: `${grant.user.firstName} ${grant.user.lastName}`.trim(),
        organizationName: grant.organization.name,
      })),
    };
  }

  async start(actor: Actor, dto: StartImpersonationDto) {
    this.assertNotImpersonating(actor);
    if (!actor.role || !PLATFORM_ROLES.has(actor.role)) {
      throw new ForbiddenException('SUPPORT_ACCESS.FORBIDDEN');
    }
    if (dto.targetUserId === actor.id) {
      throw new ForbiddenException('SUPPORT_ACCESS.CANNOT_IMPERSONATE_SELF');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: dto.targetUserId },
      include: { role: true },
    });
    if (!target || !target.isActive || target.deletedAt) {
      throw new NotFoundException('USER.NOT_FOUND');
    }

    const targetRole = target.role?.slug;
    if (targetRole === 'master') {
      throw new ForbiddenException('SUPPORT_ACCESS.HIERARCHY');
    }
    if (
      actor.role === 'admin' &&
      (targetRole === 'admin' || targetRole === 'master')
    ) {
      throw new ForbiddenException('SUPPORT_ACCESS.HIERARCHY');
    }

    const now = new Date();
    const grant = await this.resolveGrant(
      dto.targetUserId,
      dto.organizationId,
      now,
    );
    if (!grant) {
      throw new ForbiddenException('SUPPORT_ACCESS.CONSENT_REQUIRED');
    }

    const membership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: {
          userId: target.id,
          organizationId: grant.organizationId,
        },
      },
      include: {
        role: true,
        organization: { include: { plan: true } },
      },
    });
    if (!membership) {
      throw new ForbiddenException('AUTH.NOT_ORG_MEMBER');
    }

    const remainingGrantMs = grant.expiresAt.getTime() - now.getTime();
    const ttlMs = Math.min(IMPERSONATION_MAX_MS, remainingGrantMs);
    if (ttlMs <= 0) {
      throw new ForbiddenException('SUPPORT_ACCESS.CONSENT_REQUIRED');
    }
    const expiresAt = new Date(now.getTime() + ttlMs);

    const session = await this.prisma.supportImpersonationSession.create({
      data: {
        grantId: grant.id,
        adminUserId: actor.id,
        targetUserId: target.id,
        organizationId: grant.organizationId,
        reason: dto.reason?.trim() || null,
        expiresAt,
      },
    });

    const expiresIn = Math.max(1, Math.floor(ttlMs / 1000));
    const accessToken = this.jwtService.sign(
      {
        sub: target.id,
        email: target.email,
        role: target.role?.slug,
        kind: 'tenant',
        orgId: grant.organizationId,
        orgRole: membership.role.slug,
        type: 'access',
        impersonatedBy: actor.id,
        impersonationSessionId: session.id,
      },
      { expiresIn },
    );

    return {
      data: {
        accessToken,
        expiresIn,
        expiresAt,
        sessionId: session.id,
        user: {
          id: target.id,
          firstName: target.firstName,
          lastName: target.lastName,
          userName: target.userName,
          email: target.email,
          role: target.role
            ? {
                id: target.role.id,
                name: target.role.name,
                slug: target.role.slug,
              }
            : undefined,
          kind: 'tenant',
          isActive: target.isActive,
          mustChangePassword: target.mustChangePassword,
        },
        organization: {
          id: membership.organization.id,
          name: membership.organization.name,
          slug: membership.organization.slug,
          plan: membership.organization.plan
            ? {
                name: membership.organization.plan.name,
                label: membership.organization.plan.label,
                features: membership.organization.plan.features,
              }
            : null,
          subscriptionStatus: membership.organization.subscriptionStatus,
          subscriptionExpiresAt: membership.organization.subscriptionExpiresAt,
          role: membership.role.slug,
        },
        impersonation: {
          sessionId: session.id,
          impersonatedBy: actor.id,
          targetName: `${target.firstName} ${target.lastName}`.trim(),
          organizationName: membership.organization.name,
          expiresAt,
        },
      },
      message: 'SUPPORT_ACCESS.IMPERSONATION_STARTED',
    };
  }

  async stop(actor: Actor) {
    const sessionId = actor.impersonationSessionId;
    if (!sessionId) {
      throw new BadRequestException('SUPPORT_ACCESS.NOT_IMPERSONATING');
    }

    const session = await this.prisma.supportImpersonationSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      throw new UnauthorizedException('SUPPORT_ACCESS.SESSION_INVALID');
    }

    if (!session.endedAt) {
      await this.prisma.supportImpersonationSession.update({
        where: { id: session.id },
        data: { endedAt: new Date() },
      });
    }

    return {
      data: { ended: true },
      message: 'SUPPORT_ACCESS.IMPERSONATION_STOPPED',
    };
  }

  async assertSessionActive(sessionId: string): Promise<void> {
    const now = new Date();
    const session = await this.prisma.supportImpersonationSession.findUnique({
      where: { id: sessionId },
      include: { grant: true },
    });
    if (
      !session ||
      session.endedAt ||
      session.expiresAt <= now ||
      session.grant.revokedAt ||
      session.grant.expiresAt <= now
    ) {
      throw new UnauthorizedException('SUPPORT_ACCESS.SESSION_INVALID');
    }
  }

  private requireOrg(actor: Actor): string {
    if (!actor.orgId) {
      throw new BadRequestException('SUPPORT_ACCESS.ORG_REQUIRED');
    }
    return actor.orgId;
  }

  private assertNotImpersonating(actor: Actor) {
    if (actor.impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
  }

  private async findActiveGrant(
    userId: string,
    organizationId: string,
    now: Date,
  ) {
    return this.prisma.supportAccessGrant.findFirst({
      where: {
        userId,
        organizationId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async resolveGrant(
    userId: string,
    organizationId: string | undefined,
    now: Date,
  ) {
    if (organizationId) {
      return this.findActiveGrant(userId, organizationId, now);
    }
    return this.prisma.supportAccessGrant.findFirst({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async revokeActiveGrants(
    userId: string,
    organizationId: string,
    now: Date,
  ) {
    const grants = await this.prisma.supportAccessGrant.findMany({
      where: {
        userId,
        organizationId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      select: { id: true },
    });
    if (grants.length === 0) return;

    const grantIds = grants.map((grant) => grant.id);
    await this.prisma.$transaction([
      this.prisma.supportAccessGrant.updateMany({
        where: { id: { in: grantIds } },
        data: { revokedAt: now },
      }),
      this.prisma.supportImpersonationSession.updateMany({
        where: { grantId: { in: grantIds }, endedAt: null },
        data: { endedAt: now },
      }),
    ]);
  }
}
