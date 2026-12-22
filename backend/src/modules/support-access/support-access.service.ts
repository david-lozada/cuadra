import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { MailService } from '../../shared/mail/mail.service';
import { AdminApprovalsService } from '../admin/admin-approvals.service';
import { CreateSupportAccessRequestDto } from './dto/create-support-access-request.dto';
import { GrantSupportAccessDto } from './dto/grant-support-access.dto';
import { StartImpersonationDto } from './dto/start-impersonation.dto';
import {
  IMPERSONATION_MAX_MS,
  PLATFORM_ROLES,
  SUPPORT_ACCESS_DURATION_MS,
  SUPPORT_ACCESS_MAX_DURATION_MINUTES,
  SUPPORT_ACCESS_MIN_DURATION_MINUTES,
  SUPPORT_ACCESS_REQUEST_TTL_MS,
} from './support-access.constants';

type Actor = {
  id: string;
  role?: string;
  orgId?: string;
  impersonationSessionId?: string;
  impersonatedBy?: string;
};

type DbClient = Prisma.TransactionClient | PrismaService;

const REQUEST_USER_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} as const;

@Injectable()
export class SupportAccessService {
  private readonly logger = new Logger(SupportAccessService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
    private readonly approvalsService: AdminApprovalsService,
  ) {}

  async getStatus(actor: Actor) {
    const organizationId = this.requireOrg(actor);
    const now = new Date();
    await this.expireStaleRequests(now);
    const grant = await this.findActiveGrant(actor.id, organizationId, now);
    const [history, pendingRequests] = await Promise.all([
      this.prisma.supportImpersonationSession.findMany({
        where: { targetUserId: actor.id, organizationId },
        orderBy: { startedAt: 'desc' },
        take: 10,
        include: {
          adminUser: {
            select: REQUEST_USER_SELECT,
          },
        },
      }),
      this.prisma.supportAccessRequest.findMany({
        where: {
          targetUserId: actor.id,
          status: 'pending',
          expiresAt: { gt: now },
        },
        orderBy: { createdAt: 'desc' },
        include: {
          requestedBy: { select: REQUEST_USER_SELECT },
        },
      }),
    ]);

    return {
      data: {
        active: Boolean(grant),
        expiresAt: grant?.expiresAt ?? null,
        grantId: grant?.id ?? null,
        pendingRequests: pendingRequests.map((request) => ({
          id: request.id,
          reason: request.reason,
          durationMinutes: request.durationMinutes,
          createdAt: request.createdAt,
          expiresAt: request.expiresAt,
          requester: {
            id: request.requestedBy.id,
            name: this.displayName(request.requestedBy),
            email: request.requestedBy.email,
          },
        })),
        history: history.map((session) => ({
          id: session.id,
          startedAt: session.startedAt,
          endedAt: session.endedAt,
          expiresAt: session.expiresAt,
          reason: session.reason,
          admin: {
            id: session.adminUser.id,
            name: this.displayName(session.adminUser),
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

    const grant = await this.activateGrant({
      userId: actor.id,
      organizationId,
      grantedByUserId: actor.id,
      durationMs,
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

  async createRequest(actor: Actor, dto: CreateSupportAccessRequestDto) {
    this.assertNotImpersonating(actor);
    this.assertDurationMinutes(dto.durationMinutes);

    if (dto.targetUserId === actor.id) {
      throw new ForbiddenException('SUPPORT_ACCESS.CANNOT_IMPERSONATE_SELF');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: dto.targetUserId },
      include: { role: true },
    });
    if (!target || !target.isActive || target.deletedAt || target.archivedAt) {
      throw new NotFoundException('USER.NOT_FOUND');
    }
    if (target.kind !== 'tenant') {
      throw new ForbiddenException('SUPPORT_ACCESS.TARGET_NOT_TENANT');
    }

    const organizationId = await this.resolveRequestOrganization(
      target.id,
      dto.organizationId ?? target.currentOrganizationId ?? undefined,
    );

    const now = new Date();
    await this.expireStaleRequests(now);

    const existing = await this.prisma.supportAccessRequest.findFirst({
      where: {
        targetUserId: target.id,
        status: 'pending',
        expiresAt: { gt: now },
      },
    });
    if (existing) {
      throw new ConflictException('SUPPORT_ACCESS.REQUEST_ALREADY_PENDING');
    }

    const request = await this.prisma.supportAccessRequest.create({
      data: {
        requestedById: actor.id,
        targetUserId: target.id,
        organizationId,
        reason: dto.reason.trim(),
        durationMinutes: dto.durationMinutes,
        status: 'pending',
        expiresAt: new Date(now.getTime() + SUPPORT_ACCESS_REQUEST_TTL_MS),
      },
      include: {
        requestedBy: { select: REQUEST_USER_SELECT },
        targetUser: { select: REQUEST_USER_SELECT },
      },
    });

    await this.notifyTargetUser(request, target.email);
    await this.approvalsService.log({
      action: 'REQUEST_SUPPORT_ACCESS',
      entity: 'SupportAccessRequest',
      entityId: request.id,
      description: `Requested support access to "${target.email}" for ${dto.durationMinutes} minutes`,
      performedById: actor.id,
      metadata: {
        targetUserId: target.id,
        durationMinutes: dto.durationMinutes,
        organizationId,
      },
    });

    return {
      data: this.serializeAdminRequest(request),
      message: 'SUPPORT_ACCESS.REQUEST_CREATED',
    };
  }

  async listRequests() {
    const now = new Date();
    await this.expireStaleRequests(now);

    const requests = await this.prisma.supportAccessRequest.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        requestedBy: { select: REQUEST_USER_SELECT },
        targetUser: { select: REQUEST_USER_SELECT },
      },
    });

    return {
      data: requests.map((request) => this.serializeAdminRequest(request)),
    };
  }

  async cancelRequest(actor: Actor, requestId: string) {
    this.assertNotImpersonating(actor);
    const now = new Date();
    await this.expireStaleRequests(now);

    const request = await this.prisma.supportAccessRequest.findUnique({
      where: { id: requestId },
      include: {
        requestedBy: { select: REQUEST_USER_SELECT },
        targetUser: { select: REQUEST_USER_SELECT },
      },
    });
    if (!request) {
      throw new NotFoundException('SUPPORT_ACCESS.REQUEST_NOT_FOUND');
    }
    if (request.status !== 'pending' || request.expiresAt <= now) {
      throw new BadRequestException('SUPPORT_ACCESS.REQUEST_NOT_PENDING');
    }

    const updated = await this.prisma.supportAccessRequest.update({
      where: { id: request.id },
      data: { status: 'cancelled', respondedAt: now },
      include: {
        requestedBy: { select: REQUEST_USER_SELECT },
        targetUser: { select: REQUEST_USER_SELECT },
      },
    });

    await this.approvalsService.log({
      action: 'CANCEL_SUPPORT_ACCESS_REQUEST',
      entity: 'SupportAccessRequest',
      entityId: updated.id,
      description: `Cancelled support access request for "${updated.targetUser.email}"`,
      performedById: actor.id,
      metadata: { targetUserId: updated.targetUserId },
    });

    return {
      data: this.serializeAdminRequest(updated),
      message: 'SUPPORT_ACCESS.REQUEST_CANCELLED',
    };
  }

  async approveRequest(actor: Actor, requestId: string) {
    this.assertNotImpersonating(actor);
    const organizationId = this.requireOrg(actor);
    const now = new Date();
    await this.expireStaleRequests(now);

    const request = await this.requireOwnedPendingRequest(
      actor.id,
      requestId,
      now,
    );
    this.assertDurationMinutes(request.durationMinutes);

    const grant = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.supportAccessRequest.updateMany({
        where: {
          id: request.id,
          targetUserId: actor.id,
          status: 'pending',
          expiresAt: { gt: now },
        },
        data: { status: 'approved', respondedAt: now },
      });
      if (claimed.count !== 1) {
        throw new BadRequestException('SUPPORT_ACCESS.REQUEST_NOT_PENDING');
      }

      return this.activateGrant(
        {
          userId: actor.id,
          organizationId,
          grantedByUserId: actor.id,
          durationMs: request.durationMinutes * 60 * 1000,
        },
        tx,
      );
    });

    return {
      data: {
        active: true,
        grantId: grant.id,
        expiresAt: grant.expiresAt,
        requestId: request.id,
      },
      message: 'SUPPORT_ACCESS.REQUEST_APPROVED',
    };
  }

  async rejectRequest(actor: Actor, requestId: string) {
    this.assertNotImpersonating(actor);
    const now = new Date();
    await this.expireStaleRequests(now);

    const request = await this.requireOwnedPendingRequest(
      actor.id,
      requestId,
      now,
    );

    const updated = await this.prisma.supportAccessRequest.updateMany({
      where: {
        id: request.id,
        targetUserId: actor.id,
        status: 'pending',
        expiresAt: { gt: now },
      },
      data: { status: 'rejected', respondedAt: now },
    });
    if (updated.count !== 1) {
      throw new BadRequestException('SUPPORT_ACCESS.REQUEST_NOT_PENDING');
    }

    return {
      data: { id: request.id, status: 'rejected' },
      message: 'SUPPORT_ACCESS.REQUEST_REJECTED',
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

  private assertDurationMinutes(durationMinutes: number) {
    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < SUPPORT_ACCESS_MIN_DURATION_MINUTES ||
      durationMinutes > SUPPORT_ACCESS_MAX_DURATION_MINUTES
    ) {
      throw new BadRequestException('SUPPORT_ACCESS.INVALID_DURATION');
    }
  }

  private displayName(user: { firstName: string; lastName: string }): string {
    return `${user.firstName} ${user.lastName}`.trim();
  }

  private serializeAdminRequest(request: {
    id: string;
    reason: string;
    durationMinutes: number;
    status: string;
    expiresAt: Date;
    respondedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    organizationId: string | null;
    requestedBy: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
    };
    targetUser: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
    };
  }) {
    return {
      id: request.id,
      reason: request.reason,
      durationMinutes: request.durationMinutes,
      status: request.status,
      expiresAt: request.expiresAt,
      respondedAt: request.respondedAt,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
      organizationId: request.organizationId,
      requestedBy: {
        id: request.requestedBy.id,
        name: this.displayName(request.requestedBy),
        email: request.requestedBy.email,
      },
      targetUser: {
        id: request.targetUser.id,
        name: this.displayName(request.targetUser),
        email: request.targetUser.email,
      },
    };
  }

  private async expireStaleRequests(now: Date) {
    await this.prisma.supportAccessRequest.updateMany({
      where: { status: 'pending', expiresAt: { lte: now } },
      data: { status: 'expired' },
    });
  }

  private async resolveRequestOrganization(
    userId: string,
    organizationId?: string,
  ): Promise<string | null> {
    if (organizationId) {
      const membership = await this.prisma.userOrganization.findUnique({
        where: {
          userId_organizationId: { userId, organizationId },
        },
      });
      if (!membership) {
        throw new ForbiddenException('AUTH.NOT_ORG_MEMBER');
      }
      return organizationId;
    }

    const membership = await this.prisma.userOrganization.findFirst({
      where: { userId },
    });
    return membership?.organizationId ?? null;
  }

  private async requireOwnedPendingRequest(
    userId: string,
    requestId: string,
    now: Date,
  ) {
    const request = await this.prisma.supportAccessRequest.findUnique({
      where: { id: requestId },
    });
    if (!request || request.targetUserId !== userId) {
      throw new NotFoundException('SUPPORT_ACCESS.REQUEST_NOT_FOUND');
    }
    if (request.status === 'pending' && request.expiresAt <= now) {
      await this.prisma.supportAccessRequest.update({
        where: { id: request.id },
        data: { status: 'expired' },
      });
      throw new BadRequestException('SUPPORT_ACCESS.REQUEST_EXPIRED');
    }
    if (request.status !== 'pending') {
      throw new BadRequestException('SUPPORT_ACCESS.REQUEST_NOT_PENDING');
    }
    return request;
  }

  private async notifyTargetUser(
    request: {
      reason: string;
      durationMinutes: number;
      expiresAt: Date;
      requestedBy: { firstName: string; lastName: string };
    },
    email: string,
  ) {
    const frontendUrl = (
      process.env.FRONTEND_URL ?? 'http://localhost:3000'
    ).replace(/\/$/, '');
    const settingsUrl = `${frontendUrl}/settings/`;
    const requesterName = this.displayName(request.requestedBy);
    const expires = request.expiresAt.toLocaleString('es-VE');

    try {
      await this.mailService.send({
        to: email,
        subject: 'Solicitud de acceso de soporte — Cuadra',
        text: [
          `${requesterName} del equipo de Cuadra solicitó acceso de soporte a tu cuenta.`,
          '',
          `Motivo: ${request.reason}`,
          `Duración solicitada: ${request.durationMinutes} minutos.`,
          '',
          'Abre esta página para aceptar o rechazar la solicitud:',
          settingsUrl,
          '',
          `La solicitud vence el ${expires}.`,
          '',
          'Si no esperabas este mensaje, puedes rechazar la solicitud.',
        ].join('\n'),
        html: `
          <p><strong>${escapeHtml(requesterName)}</strong> del equipo de Cuadra solicitó acceso de soporte a tu cuenta.</p>
          <p>Motivo: ${escapeHtml(request.reason)}</p>
          <p>Duración solicitada: ${request.durationMinutes} minutos.</p>
          <p><a href="${escapeHtml(settingsUrl)}">Revisar solicitud de acceso de soporte</a></p>
          <p style="color:#666;font-size:14px">La solicitud vence el ${escapeHtml(expires)}.</p>
        `.trim(),
      });
    } catch (err) {
      this.logger.warn(
        `Support access request email failed for ${email}: ${
          err instanceof Error ? err.message : String(err)
        }`,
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

  private async activateGrant(
    params: {
      userId: string;
      organizationId: string;
      grantedByUserId: string;
      durationMs: number;
    },
    db: DbClient = this.prisma,
  ) {
    const membership = await db.userOrganization.findUnique({
      where: {
        userId_organizationId: {
          userId: params.userId,
          organizationId: params.organizationId,
        },
      },
    });
    if (!membership) {
      throw new ForbiddenException('AUTH.NOT_ORG_MEMBER');
    }

    const now = new Date();
    await this.revokeActiveGrants(
      params.userId,
      params.organizationId,
      now,
      db,
    );

    return db.supportAccessGrant.create({
      data: {
        userId: params.userId,
        organizationId: params.organizationId,
        grantedByUserId: params.grantedByUserId,
        expiresAt: new Date(now.getTime() + params.durationMs),
      },
    });
  }

  private async revokeActiveGrants(
    userId: string,
    organizationId: string,
    now: Date,
    db: DbClient = this.prisma,
  ) {
    const grants = await db.supportAccessGrant.findMany({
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
    const writes = [
      db.supportAccessGrant.updateMany({
        where: { id: { in: grantIds } },
        data: { revokedAt: now },
      }),
      db.supportImpersonationSession.updateMany({
        where: { grantId: { in: grantIds }, endedAt: null },
        data: { endedAt: now },
      }),
    ];

    if (db === this.prisma) {
      await this.prisma.$transaction(writes);
      return;
    }

    await Promise.all(writes);
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
