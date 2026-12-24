import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';
import { Request, Response } from 'express';
import { CacheService } from '../../../shared/cache/cache.service';
import { OrgPlanCache } from '../../../shared/cache/org-plan-cache.service';
import { PlanLevelGuard } from '../../../common/guards/plan-level.guard';
import { AdminService } from '../../admin/admin.service';
import { AdminApprovalsService } from '../../admin/admin-approvals.service';
import { PaymentsService } from '../../payments/payments.service';
import { SubscriptionLifecycleService } from '../../subscriptions/subscription-lifecycle.service';
import { SubscriptionPaymentService } from '../../subscriptions/subscription-payment.service';
import { SUBSCRIPTION_STATUS } from '../../subscriptions/constants';
import { ContextService } from '../context.service';
import { TenantMiddleware } from '../tenant.middleware';

const ORG_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const OTHER_ORG_ID = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const FREE_PLAN_ID = '11111111-1111-1111-1111-111111111111';
const PRO_PLAN_ID = '22222222-2222-2222-2222-222222222222';

interface OrgRow {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  archivedAt: Date | null;
  planId: string | null;
  plan: { id: string; name: string; features: string } | null;
  userMemberships: unknown[];
}

/**
 * Proves the plan snapshot in `plan:${orgId}` is reused for the full TTL,
 * and that an upgrade/downgrade/suspension is visible on the next request.
 */
describe('plan cache invalidation', () => {
  let cache: CacheService;
  let context: ContextService;
  let middleware: TenantMiddleware;
  let guard: PlanLevelGuard;
  let admin: AdminService;
  let org: OrgRow;
  let orgFindUniqueCalls: number;

  const freePlan = {
    id: FREE_PLAN_ID,
    name: 'free',
    features: '[]',
  };
  const proPlan = {
    id: PRO_PLAN_ID,
    name: 'professional',
    features: '["sales"]',
  };

  const prisma = {
    organization: {
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    plan: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    userOrganization: { findUnique: jest.fn() },
    company: { findMany: jest.fn().mockResolvedValue([]) },
    userCompany: { findMany: jest.fn().mockResolvedValue([]) },
  };

  const req = {
    headers: { authorization: 'Bearer token' },
    cookies: {},
  } as unknown as Request;

  const exec = {
    getHandler: () => 'handler',
    getClass: () => 'class',
    switchToHttp: () => ({
      getRequest: () => ({ user: { role: 'employee' } }),
    }),
  } as unknown as ExecutionContext;

  function resetOrg(plan: typeof freePlan | typeof proPlan) {
    org = {
      id: ORG_ID,
      name: 'Acme',
      slug: 'acme',
      isActive: true,
      archivedAt: null,
      planId: plan.id,
      plan: { ...plan },
      userMemberships: [],
    };
  }

  beforeEach(() => {
    delete process.env.REDIS_URL;
    orgFindUniqueCalls = 0;
    resetOrg(freePlan);

    cache = new CacheService();
    cache.onModuleInit();
    context = new ContextService();

    prisma.organization.findUnique.mockImplementation(
      (args: {
        where: {
          id?: string;
          slug?: string;
          isActive?: boolean;
          archivedAt?: null;
        };
      }) => {
        orgFindUniqueCalls += 1;
        if (args.where.slug) {
          return Promise.resolve(args.where.slug === org.slug ? org : null);
        }
        if (args.where.id && args.where.id !== org.id)
          return Promise.resolve(null);
        if (args.where.isActive === true && !org.isActive) {
          return Promise.resolve(null);
        }
        if (args.where.archivedAt === null && org.archivedAt) {
          return Promise.resolve(null);
        }
        return Promise.resolve({
          ...org,
          plan: org.plan ? { ...org.plan } : null,
        });
      },
    );
    prisma.organization.update.mockImplementation(
      (args: { data: Record<string, unknown> }) => {
        if (typeof args.data.slug === 'string') org.slug = args.data.slug;
        if (typeof args.data.name === 'string') org.name = args.data.name;
        if (args.data.isActive !== undefined) {
          org.isActive = Boolean(args.data.isActive);
        }
        if (args.data.archivedAt !== undefined) {
          org.archivedAt = (args.data.archivedAt as Date | null) ?? null;
        }
        if (args.data.planId !== undefined) {
          const planId = args.data.planId as string | null;
          org.planId = planId;
          if (planId === proPlan.id) org.plan = { ...proPlan };
          else if (planId === freePlan.id) org.plan = { ...freePlan };
          else org.plan = null;
        }
        return Promise.resolve({
          ...org,
          plan: org.plan ? { ...org.plan } : null,
        });
      },
    );
    prisma.organization.findMany.mockResolvedValue([
      { id: ORG_ID },
      { id: OTHER_ORG_ID },
    ]);
    prisma.userOrganization.findUnique.mockResolvedValue({
      isActive: true,
      role: { slug: 'employee' },
      user: { isActive: true, archivedAt: null },
      organization: { isActive: true, archivedAt: null },
    });
    prisma.plan.findUnique.mockResolvedValue({ ...proPlan });
    prisma.plan.update.mockImplementation(
      (args: { data: Record<string, unknown> }) => {
        if (typeof args.data.features === 'string' && org.plan) {
          org.plan = { ...org.plan, features: args.data.features };
        }
        if (typeof args.data.name === 'string' && org.plan) {
          org.plan = { ...org.plan, name: args.data.name };
        }
        return Promise.resolve({ ...(org.plan ?? proPlan) });
      },
    );

    const jwt = {
      verify: jest.fn().mockReturnValue({
        sub: 'user-1',
        orgId: ORG_ID,
        role: 'employee',
      }),
    };
    const orgPlanCache = new OrgPlanCache(cache);
    middleware = new TenantMiddleware(
      context,
      prisma as never,
      jwt as never,
      orgPlanCache,
    );
    guard = new PlanLevelGuard(
      { getAllAndOverride: () => 'professional' } as unknown as Reflector,
      context,
    );
    admin = new AdminService(
      prisma as never,
      context,
      { sendInvite: jest.fn() } as never,
      orgPlanCache,
      { issueForUser: jest.fn() } as never,
    );
  });

  afterEach(async () => {
    await cache.onModuleDestroy();
  });

  async function nextRequest(): Promise<{
    allowed: boolean;
    plan?: string;
    slug?: string;
    features?: string[];
    error?: string;
  }> {
    let result: {
      allowed: boolean;
      plan?: string;
      slug?: string;
      features?: string[];
      error?: string;
    } = { allowed: false };

    await middleware.use(req, {} as Response, () => {
      const current = context.getCurrent();
      try {
        const allowed = guard.canActivate(exec);
        result = {
          allowed,
          plan: current?.plan?.name,
          slug: current?.organizationSlug,
          features: current?.planFeatures,
        };
      } catch (err) {
        result = {
          allowed: false,
          plan: current?.plan?.name,
          slug: current?.organizationSlug,
          features: current?.planFeatures,
          error: err instanceof ForbiddenException ? err.message : String(err),
        };
      }
    });

    return result;
  }

  test('reuses the cached plan and does not read the organization again', async () => {
    await nextRequest();
    const readsAfterFirst = orgFindUniqueCalls;
    const second = await nextRequest();

    expect(second.plan).toBe('free');
    expect(second.error).toBe('PLAN.UPGRADE_REQUIRED');
    expect(orgFindUniqueCalls).toBe(readsAfterFirst);
  });

  test('upgrade via updateOrg opens plan-gated access on the next request', async () => {
    const before = await nextRequest();
    expect(before.error).toBe('PLAN.UPGRADE_REQUIRED');

    await admin.updateOrg(ORG_ID, { planId: PRO_PLAN_ID }, 'master');

    const after = await nextRequest();
    expect(after.plan).toBe('professional');
    expect(after.allowed).toBe(true);
    expect(after.error).toBeUndefined();
  });

  test('downgrade via updateOrg blocks plan-gated access on the next request', async () => {
    resetOrg(proPlan);
    const before = await nextRequest();
    expect(before.allowed).toBe(true);

    await admin.updateOrg(ORG_ID, { planId: FREE_PLAN_ID }, 'master');

    const after = await nextRequest();
    expect(after.plan).toBe('free');
    expect(after.error).toBe('PLAN.UPGRADE_REQUIRED');
  });

  test('deactivating an org drops the cached plan immediately', async () => {
    resetOrg(proPlan);
    expect((await nextRequest()).allowed).toBe(true);

    await admin.updateOrg(ORG_ID, { isActive: false }, 'master');

    const after = await nextRequest();
    expect(after.plan).toBeUndefined();
    expect(after.error).toBe('PLAN.NO_PLAN');
  });

  test('archiving an org drops the cached plan immediately', async () => {
    resetOrg(proPlan);
    expect((await nextRequest()).allowed).toBe(true);

    await admin.archiveOrg(ORG_ID, 'master-1');

    const after = await nextRequest();
    expect(after.plan).toBeUndefined();
    expect(after.error).toBe('PLAN.NO_PLAN');
  });

  test('renaming an org refreshes the cached slug on the next request', async () => {
    await nextRequest();

    await admin.updateOrg(ORG_ID, { name: 'New Name' }, 'admin');

    const after = await nextRequest();
    expect(after.slug).toBe('new-name');
  });

  test('changing plan features refreshes every org cached on that plan', async () => {
    resetOrg(proPlan);
    org.plan = { ...proPlan, features: '[]' };
    await cache.set(
      `plan:${OTHER_ORG_ID}`,
      {
        organizationId: OTHER_ORG_ID,
        organizationSlug: 'other',
        planName: 'professional',
        features: [],
      },
      600,
    );
    await nextRequest();

    await admin.updatePlan(PRO_PLAN_ID, { features: '["sales"]' });

    const after = await nextRequest();
    expect(after.features).toEqual(['sales']);
    await expect(cache.get(`plan:${OTHER_ORG_ID}`)).resolves.toBeNull();
  });

  test('a plan price change leaves the org plan cache in place', async () => {
    resetOrg(proPlan);
    await nextRequest();
    const reads = orgFindUniqueCalls;

    await admin.updatePlan(PRO_PLAN_ID, { amount: 99 });
    await nextRequest();

    expect(orgFindUniqueCalls).toBe(reads);
  });
});

describe('plan cache invalidation on billing writes', () => {
  let cache: CacheService;

  beforeEach(() => {
    delete process.env.REDIS_URL;
    cache = new CacheService();
    cache.onModuleInit();
  });

  afterEach(async () => {
    await cache.onModuleDestroy();
  });

  async function seedPlan(orgId: string, planName: string) {
    await cache.set(
      `plan:${orgId}`,
      {
        organizationId: orgId,
        organizationSlug: 'acme',
        planName,
        features: [],
      },
      600,
    );
  }

  test('an approved Stripe checkout clears the org plan cache', async () => {
    await seedPlan(ORG_ID, 'free');
    const prisma = {
      organization: { update: jest.fn().mockResolvedValue({}) },
    };
    const payments = new PaymentsService(
      prisma as never,
      new OrgPlanCache(cache),
    );

    await payments.handleWebhook({
      id: 'evt_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          metadata: { organizationId: ORG_ID, planId: PRO_PLAN_ID },
        },
      },
    });

    await expect(cache.get(`plan:${ORG_ID}`)).resolves.toBeNull();
  });

  test('a Stripe checkout without org metadata keeps the cache', async () => {
    await seedPlan(ORG_ID, 'free');
    const prisma = {
      organization: { update: jest.fn() },
    };
    const payments = new PaymentsService(
      prisma as never,
      new OrgPlanCache(cache),
    );

    await payments.handleWebhook({
      id: 'evt_2',
      type: 'checkout.session.completed',
      data: { object: {} },
    });

    await expect(cache.get(`plan:${ORG_ID}`)).resolves.toMatchObject({
      planName: 'free',
    });
    expect(prisma.organization.update).not.toHaveBeenCalled();
  });

  test('approving a subscription payment clears the org plan cache', async () => {
    await seedPlan(ORG_ID, 'free');
    const tx = {
      subscriptionPayment: {
        update: jest
          .fn()
          .mockResolvedValue({ id: 'pay-1', status: 'approved' }),
      },
      organization: {
        findUnique: jest.fn().mockResolvedValue({
          subscriptionStatus: SUBSCRIPTION_STATUS.INACTIVE,
          subscriptionExpiresAt: null,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const prisma = {
      subscriptionPayment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'pay-1',
          status: 'pending',
          organizationId: ORG_ID,
          planId: PRO_PLAN_ID,
          billingInterval: 'monthly',
          amountUsd: 29,
          plan: { label: 'Profesional' },
          organization: { name: 'Org' },
        }),
      },
      userOrganization: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(
        async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
      ),
    };
    const service = new SubscriptionPaymentService(
      prisma as never,
      new ContextService(),
      new OrgPlanCache(cache),
      { log: jest.fn() } as never,
      { send: jest.fn() } as never,
      { open: jest.fn() } as never,
      {
        issueForApprovedPayment: jest.fn().mockResolvedValue({
          id: 'inv-1',
          invoiceNumber: 'CUAD-2026-000001',
        }),
        renderPdfForPayment: jest.fn().mockResolvedValue(null),
      } as never,
      {
        applyOnApprove: jest.fn().mockResolvedValue(undefined),
        releaseOnReject: jest.fn().mockResolvedValue(undefined),
      } as never,
    );

    await service.review('pay-1', { status: 'approved' }, 'reviewer-1');

    await expect(cache.get(`plan:${ORG_ID}`)).resolves.toBeNull();
  });

  test('rejecting a subscription payment keeps the org plan cache', async () => {
    await seedPlan(ORG_ID, 'free');
    const tx = {
      subscriptionPayment: {
        update: jest
          .fn()
          .mockResolvedValue({ id: 'pay-1', status: 'rejected' }),
      },
      organization: { findUnique: jest.fn(), update: jest.fn() },
    };
    const prisma = {
      subscriptionPayment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'pay-1',
          status: 'pending',
          organizationId: ORG_ID,
          planId: PRO_PLAN_ID,
          billingInterval: 'monthly',
          amountUsd: 29,
          plan: { label: 'Profesional' },
          organization: { name: 'Org' },
        }),
      },
      userOrganization: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(
        async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
      ),
    };
    const service = new SubscriptionPaymentService(
      prisma as never,
      new ContextService(),
      new OrgPlanCache(cache),
      { log: jest.fn() } as never,
      { send: jest.fn() } as never,
      { open: jest.fn() } as never,
      {
        issueForApprovedPayment: jest.fn(),
        renderPdfForPayment: jest.fn(),
      } as never,
      {
        applyOnApprove: jest.fn().mockResolvedValue(undefined),
        releaseOnReject: jest.fn().mockResolvedValue(undefined),
      } as never,
    );

    await service.review('pay-1', { status: 'rejected' }, 'reviewer-1');

    await expect(cache.get(`plan:${ORG_ID}`)).resolves.toMatchObject({
      planName: 'free',
    });
    expect(tx.organization.update).not.toHaveBeenCalled();
  });

  test('lifecycle expiry to Básico clears the org plan cache', async () => {
    await seedPlan(ORG_ID, 'professional');
    const prisma = {
      organization: {
        findUnique: jest.fn().mockResolvedValue({
          id: ORG_ID,
          planId: PRO_PLAN_ID,
          plan: { name: 'professional' },
          subscriptionStatus: SUBSCRIPTION_STATUS.ACTIVE,
          subscriptionExpiresAt: new Date(Date.now() - 8 * 86400000),
        }),
        update: jest.fn().mockResolvedValue({}),
        findMany: jest.fn(),
      },
      plan: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: FREE_PLAN_ID, name: 'basico' }),
      },
    };
    const service = new SubscriptionLifecycleService(
      prisma as never,
      new OrgPlanCache(cache),
    );

    await service.evaluateSubscription(ORG_ID);

    await expect(cache.get(`plan:${ORG_ID}`)).resolves.toBeNull();
  });

  test('rejecting an org update restores access from the reverted plan', async () => {
    await seedPlan(ORG_ID, 'professional');
    const prisma = {
      adminApproval: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'approval-1',
          status: 'pending',
          action: 'UPDATE_ORG',
          entity: 'Organization',
          entityId: ORG_ID,
          metadata: { oldValues: { planId: FREE_PLAN_ID, name: 'Acme' } },
        }),
        update: jest
          .fn()
          .mockResolvedValue({ id: 'approval-1', status: 'rejected' }),
      },
      organization: {
        update: jest.fn().mockResolvedValue({}),
        findMany: jest.fn(),
      },
    };
    const approvals = new AdminApprovalsService(
      prisma as never,
      new OrgPlanCache(cache),
    );

    await approvals.reject('approval-1', 'master-1', 'revert upgrade');

    await expect(cache.get(`plan:${ORG_ID}`)).resolves.toBeNull();
  });

  test('rejecting a plan edit clears every org cached on that plan', async () => {
    await seedPlan(ORG_ID, 'starter');
    await seedPlan(OTHER_ORG_ID, 'starter');
    const prisma = {
      adminApproval: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'approval-2',
          status: 'pending',
          action: 'UPDATE_PLAN',
          entity: 'Plan',
          entityId: PRO_PLAN_ID,
          metadata: { oldValues: { name: 'starter', features: '[]' } },
        }),
        update: jest
          .fn()
          .mockResolvedValue({ id: 'approval-2', status: 'rejected' }),
      },
      plan: { update: jest.fn().mockResolvedValue({}) },
      organization: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: ORG_ID }, { id: OTHER_ORG_ID }]),
      },
    };
    const approvals = new AdminApprovalsService(
      prisma as never,
      new OrgPlanCache(cache),
    );

    await approvals.reject('approval-2', 'master-1');

    await expect(cache.get(`plan:${ORG_ID}`)).resolves.toBeNull();
    await expect(cache.get(`plan:${OTHER_ORG_ID}`)).resolves.toBeNull();
  });

  test('deactivating a newly created org on rejection clears its plan cache', async () => {
    await seedPlan(ORG_ID, 'free');
    const prisma = {
      adminApproval: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'approval-3',
          status: 'pending',
          action: 'CREATE_ORG',
          entity: 'Organization',
          entityId: ORG_ID,
          metadata: {},
        }),
        update: jest
          .fn()
          .mockResolvedValue({ id: 'approval-3', status: 'rejected' }),
      },
      organization: { update: jest.fn().mockResolvedValue({}) },
    };
    const approvals = new AdminApprovalsService(
      prisma as never,
      new OrgPlanCache(cache),
    );

    await approvals.reject('approval-3', 'master-1');

    await expect(cache.get(`plan:${ORG_ID}`)).resolves.toBeNull();
  });

  test('restoring a deleted org clears its plan cache', async () => {
    await seedPlan(ORG_ID, 'professional');
    const prisma = {
      adminApproval: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'approval-4',
          status: 'pending',
          action: 'DELETE_ORG',
          entity: 'Organization',
          entityId: ORG_ID,
          metadata: {},
        }),
        update: jest
          .fn()
          .mockResolvedValue({ id: 'approval-4', status: 'rejected' }),
      },
      organization: { update: jest.fn().mockResolvedValue({}) },
    };
    const approvals = new AdminApprovalsService(
      prisma as never,
      new OrgPlanCache(cache),
    );

    await approvals.reject('approval-4', 'master-1');

    await expect(cache.get(`plan:${ORG_ID}`)).resolves.toBeNull();
  });
});
