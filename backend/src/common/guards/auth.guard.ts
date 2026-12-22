import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { readExplicitOrganizationId } from '../../modules/tenant/resolve-request-org';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request: {
      headers: Record<string, string | string[] | undefined>;
      cookies?: Record<string, string | undefined>;
      user?: Record<string, unknown>;
    } = context.switchToHttp().getRequest();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException();
    }

    try {
      const payload = await this.jwtService.verifyAsync<{
        type?: string;
        sub?: string;
        email?: string;
        role?: string;
        kind?: string;
        orgId?: string;
        orgRole?: string;
        impersonationSessionId?: string;
        impersonatedBy?: string;
      }>(token);

      if (payload.type !== 'access') {
        throw new UnauthorizedException();
      }

      const jwtOrgId =
        typeof payload.orgId === 'string' ? payload.orgId : undefined;
      const payloadKind =
        payload.kind === 'platform' || payload.kind === 'tenant'
          ? payload.kind
          : undefined;

      if (typeof payload.sub !== 'string') {
        throw new UnauthorizedException();
      }

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          isActive: true,
          archivedAt: true,
          email: true,
          role: { select: { slug: true } },
          kind: true,
        },
      });

      if (!user || !user.isActive || user.archivedAt) {
        throw new UnauthorizedException();
      }

      const kind = user.kind ?? payloadKind ?? 'tenant';
      const platformSession =
        kind === 'platform' &&
        typeof payload.impersonationSessionId !== 'string';
      const explicitOrg = platformSession
        ? { explicit: false as const }
        : readExplicitOrganizationId(request);
      const tenantOrgId = platformSession
        ? undefined
        : (explicitOrg.organizationId ?? jwtOrgId);

      let membershipOrgRole: string | undefined;
      if (tenantOrgId) {
        const membership = await this.prisma.userOrganization.findUnique({
          where: {
            userId_organizationId: {
              userId: payload.sub,
              organizationId: tenantOrgId,
            },
          },
          select: { isActive: true, role: { select: { slug: true } } },
        });
        if (!membership || membership.isActive === false) {
          if (explicitOrg.explicit || membership) {
            throw new ForbiddenException('AUTH.NOT_ORG_MEMBER');
          }
        } else {
          membershipOrgRole = membership.role.slug;
        }
      }

      const impersonationSessionId =
        typeof payload.impersonationSessionId === 'string'
          ? payload.impersonationSessionId
          : undefined;
      const impersonatedBy =
        typeof payload.impersonatedBy === 'string'
          ? payload.impersonatedBy
          : undefined;

      if (impersonationSessionId) {
        await this.assertImpersonationSession(
          impersonationSessionId,
          payload.sub,
        );
      }

      request.user = {
        id: payload.sub,
        email: user.email ?? payload.email,
        // Prefer live DB system role over JWT claim (stale after role change).
        role: user.role?.slug ?? payload.role,
        kind,
        orgId: tenantOrgId,
        orgRole: platformSession ? undefined : membershipOrgRole,
        impersonationSessionId,
        impersonatedBy,
      };
      return true;
    } catch (err) {
      if (
        err instanceof ForbiddenException ||
        err instanceof UnauthorizedException
      ) {
        throw err;
      }
      throw new UnauthorizedException();
    }
  }

  private async assertImpersonationSession(
    sessionId: string,
    targetUserId: string,
  ): Promise<void> {
    const now = new Date();
    const session = await this.prisma.supportImpersonationSession.findUnique({
      where: { id: sessionId },
      include: { grant: true },
    });
    if (
      !session ||
      session.targetUserId !== targetUserId ||
      session.endedAt ||
      session.expiresAt <= now ||
      session.grant.revokedAt ||
      session.grant.expiresAt <= now
    ) {
      throw new UnauthorizedException();
    }
  }

  private extractTokenFromHeader(request: {
    headers: Record<string, string | string[] | undefined>;
  }): string | undefined {
    const authHeader = request.headers['authorization'];
    if (!authHeader || typeof authHeader !== 'string') return undefined;

    const [type, token] = authHeader.split(' ');
    return type === 'Bearer' ? token : undefined;
  }
}
