import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request, Response, NextFunction } from 'express';
import { ContextService, TenantContext } from './context.service';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { OrgPlanCache } from '../../shared/cache/org-plan-cache.service';
import { readExplicitOrganizationId } from './resolve-request-org';
import {
  readRequestedCompanyId,
  resolveActiveCompanyId,
} from '../companies/company-access';
import { readBodyCompanyId } from '../companies/company-scope';

interface CachedOrgPlan {
  organizationId: string;
  organizationSlug: string;
  planName?: string;
  features: string[];
}

interface TokenPayload {
  sub?: string;
  orgId?: string;
  orgRole?: string;
  role?: string;
  kind?: string;
  impersonationSessionId?: string;
}

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(
    private readonly contextService: ContextService,
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly orgPlanCache: OrgPlanCache,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const tokenPayload = this.extractTokenPayload(req);
    const resolved = await this.resolveOrgContext(req, tokenPayload);
    if (!resolved) {
      await this.contextService.run({} as TenantContext, async () => {
        next();
      });
      return;
    }

    let cached = await this.orgPlanCache.get<CachedOrgPlan>(
      resolved.organizationId,
    );

    if (!cached) {
      const org = await this.prisma.organization.findUnique({
        where: {
          id: resolved.organizationId,
          isActive: true,
          archivedAt: null,
        },
        include: { plan: true },
      });

      if (!org) {
        if (resolved.explicit) {
          throw new ForbiddenException('AUTH.NOT_ORG_MEMBER');
        }
        await this.contextService.run({} as TenantContext, async () => {
          next();
        });
        return;
      }

      let features: string[] = [];
      try {
        features = org.plan ? JSON.parse(org.plan.features) : [];
      } catch {
        features = [];
      }

      cached = {
        organizationId: org.id,
        organizationSlug: org.slug,
        planName: org.plan?.name,
        features,
      };
      await this.orgPlanCache.set(resolved.organizationId, cached);
    }

    const systemRole = tokenPayload.role;
    const requestedCompany = readRequestedCompanyId(req);
    const bodyCompanyId = readBodyCompanyId(req.body);
    const companyId =
      tokenPayload.sub && resolved.orgRole
        ? await resolveActiveCompanyId(this.prisma, {
            userId: tokenPayload.sub,
            organizationId: cached.organizationId,
            orgRole: resolved.orgRole,
            requestedCompanyId: requestedCompany.companyId,
            explicit: requestedCompany.explicit,
          })
        : undefined;
    if (bodyCompanyId && tokenPayload.sub && resolved.orgRole) {
      const allowedBodyCompanyId = await resolveActiveCompanyId(this.prisma, {
        userId: tokenPayload.sub,
        organizationId: cached.organizationId,
        orgRole: resolved.orgRole,
        requestedCompanyId: bodyCompanyId,
        explicit: true,
      });
      if (
        companyId &&
        allowedBodyCompanyId &&
        allowedBodyCompanyId !== companyId
      ) {
        throw new ForbiddenException('COMPANY.ACCESS_DENIED');
      }
    }
    const ctx: TenantContext = {
      organizationId: cached.organizationId,
      organizationSlug: cached.organizationSlug,
      companyId,
      orgRole: resolved.orgRole,
      userId: tokenPayload.sub,
      systemRole,
      isSuperAdmin: systemRole === 'master',
      plan: cached.planName
        ? { name: cached.planName, features: cached.features }
        : undefined,
      planFeatures: cached.features,
    };

    await this.contextService.run(ctx, async () => {
      next();
    });
  }

  private extractTokenPayload(req: Request): TokenPayload {
    const authHeader = req.headers['authorization'];
    if (!authHeader || typeof authHeader !== 'string') return {};
    const [type, token] = authHeader.split(' ');
    if (type !== 'Bearer' || !token) return {};
    try {
      return this.jwtService.verify(token) as TokenPayload;
    } catch {
      return {};
    }
  }

  private async resolveOrgContext(
    req: Request,
    tokenPayload: TokenPayload,
  ): Promise<
    { organizationId: string; orgRole?: string; explicit: boolean } | undefined
  > {
    const userId = tokenPayload.sub;
    if (
      tokenPayload.kind === 'platform' &&
      !tokenPayload.impersonationSessionId
    ) {
      return undefined;
    }

    const explicit = readExplicitOrganizationId(req);
    const requestedOrgId =
      explicit.organizationId ?? tokenPayload.orgId ?? undefined;
    if (!requestedOrgId) return undefined;

    if (!userId) {
      if (explicit.explicit) {
        throw new ForbiddenException('AUTH.NOT_ORG_MEMBER');
      }
      return undefined;
    }

    const membership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId: requestedOrgId,
        },
      },
      include: {
        role: { select: { slug: true } },
        user: { select: { isActive: true, archivedAt: true } },
        organization: { select: { isActive: true, archivedAt: true } },
      },
    });

    if (
      !membership ||
      !membership.isActive ||
      !membership.user.isActive ||
      membership.user.archivedAt ||
      !membership.organization.isActive ||
      membership.organization.archivedAt
    ) {
      if (explicit.explicit) {
        throw new ForbiddenException('AUTH.NOT_ORG_MEMBER');
      }
      return undefined;
    }

    return {
      organizationId: requestedOrgId,
      orgRole: membership.role.slug,
      explicit: explicit.explicit,
    };
  }
}
