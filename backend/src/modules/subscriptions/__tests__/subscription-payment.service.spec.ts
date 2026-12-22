import { SubscriptionPaymentService } from '../subscription-payment.service';
import { ContextService } from '../../tenant/context.service';
import { SUBSCRIPTION_STATUS } from '../constants';

describe('SubscriptionPaymentService billing intervals', () => {
  const orgId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const planId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

  function createService(prisma: unknown) {
    const context = new ContextService();
    const cache = { invalidate: jest.fn() };
    const service = new SubscriptionPaymentService(
      prisma as never,
      context,
      cache as never,
    );
    return { service, context, cache };
  }

  it('creates an annual payment using the annual plan amount', async () => {
    const prisma = {
      plan: {
        findUnique: jest.fn().mockResolvedValue({
          id: planId,
          isActive: true,
          amount: 2900,
          annualAmount: 29000,
        }),
      },
      subscriptionPayment: {
        create: jest.fn().mockImplementation(async ({ data }) => data),
      },
    };
    const { service, context } = createService(prisma);

    await context.run({ organizationId: orgId }, async () => {
      const payment = await service.create(
        {
          planId,
          method: 'cash_usd',
          billingInterval: 'annual',
        },
        'user-1',
      );
      expect(payment.amountUsd).toBe(290);
      expect(payment.billingInterval).toBe('annual');
    });
  });

  it('extends an approved annual payment by 365 days', async () => {
    const now = Date.now();
    const tx = {
      subscriptionPayment: {
        update: jest
          .fn()
          .mockResolvedValue({ id: 'pay-1', status: 'approved' }),
      },
      organization: {
        findUnique: jest.fn().mockResolvedValue({
          subscriptionStatus: SUBSCRIPTION_STATUS.TRIALING,
          subscriptionExpiresAt: new Date(now + 5 * 86400000),
        }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const prisma = {
      subscriptionPayment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'pay-1',
          status: 'pending',
          organizationId: orgId,
          planId,
          billingInterval: 'annual',
        }),
      },
      $transaction: jest.fn(
        async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
      ),
    };
    const { service, cache } = createService(prisma);

    await service.review('pay-1', { status: 'approved' }, 'reviewer-1');

    const update = tx.organization.update.mock.calls[0][0];
    const expiresAt = update.data.subscriptionExpiresAt as Date;
    const days = (expiresAt.getTime() - (now + 5 * 86400000)) / 86400000;
    expect(Math.round(days)).toBe(365);
    expect(update.data.billingInterval).toBe('annual');
    expect(update.data.subscriptionStatus).toBe(SUBSCRIPTION_STATUS.ACTIVE);
    expect(cache.invalidate).toHaveBeenCalledWith(orgId);
  });
});

describe('SubscriptionPaymentService.getActivePlans', () => {
  it('returns active plans ordered by amount ascending', async () => {
    const plans = [
      {
        id: 'plan-low',
        name: 'basico',
        label: 'Básico',
        amount: 19,
        annualAmount: 190,
        currency: 'usd',
        interval: 'monthly',
        maxUsers: 5,
        features: '[]',
        isActive: true,
      },
    ];
    const prisma = {
      plan: {
        findMany: jest.fn().mockResolvedValue(plans),
      },
    };
    const context = new ContextService();
    const cache = { invalidate: jest.fn() };
    const service = new SubscriptionPaymentService(
      prisma as never,
      context,
      cache as never,
    );

    await expect(service.getActivePlans()).resolves.toEqual({ data: plans });
    expect(prisma.plan.findMany).toHaveBeenCalledWith({
      where: { isActive: true, deletedAt: null },
      orderBy: { amount: 'asc' },
      select: {
        id: true,
        name: true,
        label: true,
        amount: true,
        annualAmount: true,
        currency: true,
        interval: true,
        maxUsers: true,
        features: true,
        isActive: true,
      },
    });
  });
});
