import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { OrgPlanCache } from '../../shared/cache/org-plan-cache.service';
import { PLAN_NAMES } from '../../common/plans/plan-catalog';
import {
  SUBSCRIPTION_STATUS,
  GRACE_PERIOD_DAYS,
  DAY_MS,
  trialExpiry,
} from './constants';

@Injectable()
export class SubscriptionLifecycleService {
  private readonly logger = new Logger(SubscriptionLifecycleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly orgPlanCache: OrgPlanCache,
  ) {}

  async evaluateSubscription(organizationId: string): Promise<void> {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        planId: true,
        plan: { select: { name: true } },
        subscriptionStatus: true,
        subscriptionExpiresAt: true,
      },
    });
    if (!org) return;

    if (!org.planId) {
      if (org.subscriptionStatus !== SUBSCRIPTION_STATUS.INACTIVE) {
        await this.prisma.organization.update({
          where: { id: organizationId },
          data: {
            subscriptionStatus: SUBSCRIPTION_STATUS.INACTIVE,
            subscriptionExpiresAt: null,
          },
        });
      }
      return;
    }

    if (!org.subscriptionExpiresAt) {
      if (org.subscriptionStatus === SUBSCRIPTION_STATUS.INACTIVE) {
        return;
      }
      if (org.subscriptionStatus === SUBSCRIPTION_STATUS.ACTIVE) {
        await this.prisma.organization.update({
          where: { id: organizationId },
          data: {
            subscriptionStatus: SUBSCRIPTION_STATUS.ACTIVE,
            subscriptionExpiresAt: new Date(Date.now() + 30 * DAY_MS),
          },
        });
        return;
      }
      await this.prisma.organization.update({
        where: { id: organizationId },
        data: {
          subscriptionStatus: SUBSCRIPTION_STATUS.TRIALING,
          subscriptionExpiresAt: trialExpiry(),
        },
      });
      return;
    }

    const now = new Date();

    if (org.subscriptionExpiresAt > now) {
      const expectedStatus =
        org.subscriptionStatus === SUBSCRIPTION_STATUS.TRIALING
          ? SUBSCRIPTION_STATUS.TRIALING
          : SUBSCRIPTION_STATUS.ACTIVE;
      if (org.subscriptionStatus !== expectedStatus) {
        await this.prisma.organization.update({
          where: { id: organizationId },
          data: { subscriptionStatus: expectedStatus },
        });
      }
      return;
    }

    const daysSinceExpiry = Math.floor(
      (now.getTime() - org.subscriptionExpiresAt.getTime()) / DAY_MS,
    );

    if (daysSinceExpiry <= GRACE_PERIOD_DAYS) {
      if (org.subscriptionStatus !== SUBSCRIPTION_STATUS.PAST_DUE) {
        await this.prisma.organization.update({
          where: { id: organizationId },
          data: { subscriptionStatus: SUBSCRIPTION_STATUS.PAST_DUE },
        });
      }
      return;
    }

    const basicoPlan = await this.prisma.plan.findFirst({
      where: { name: { in: [PLAN_NAMES.BASICO, 'free', 'Free'] } },
    });
    if (!basicoPlan) {
      this.logger.warn(
        `Básico plan not found, cannot expire org ${organizationId}`,
      );
      return;
    }

    await this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        planId: basicoPlan.id,
        subscriptionStatus: SUBSCRIPTION_STATUS.INACTIVE,
        subscriptionExpiresAt: null,
      },
    });
    await this.orgPlanCache.invalidate(organizationId);
    this.logger.log(
      `Organization ${organizationId} subscription expired; moved to Básico inactive`,
    );
  }

  async evaluateAllActive(): Promise<void> {
    const BATCH_SIZE = 100;
    const CONCURRENCY = 10;
    let cursor: string | undefined;

    do {
      const orgs = await this.prisma.organization.findMany({
        where: {
          planId: { not: null },
          deletedAt: null,
          ...(cursor ? { id: { gt: cursor } } : {}),
        },
        select: { id: true },
        orderBy: { id: 'asc' },
        take: BATCH_SIZE,
      });

      for (let i = 0; i < orgs.length; i += CONCURRENCY) {
        const chunk = orgs.slice(i, i + CONCURRENCY);
        await Promise.allSettled(
          chunk.map((org) =>
            this.evaluateSubscription(org.id).catch((error) => {
              this.logger.error(`Failed to evaluate org ${org.id}`, error);
            }),
          ),
        );
      }

      cursor =
        orgs.length === BATCH_SIZE ? orgs[orgs.length - 1].id : undefined;
    } while (cursor);
  }
}
