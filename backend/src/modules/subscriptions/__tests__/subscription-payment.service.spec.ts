import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Readable } from 'stream';
import { SubscriptionPaymentService } from '../subscription-payment.service';
import { ContextService } from '../../tenant/context.service';
import { SUBSCRIPTION_STATUS } from '../constants';

describe('SubscriptionPaymentService', () => {
  const orgId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const planId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const paymentId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const userId = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
  const reviewerId = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';

  function createService(
    prisma: unknown,
    extras?: {
      auditLog?: { log: jest.Mock };
      mail?: {
        send?: jest.Mock;
        sendSubscriptionPaymentSubmitted?: jest.Mock;
        sendSubscriptionApproved?: jest.Mock;
        sendSubscriptionRejected?: jest.Mock;
      };
      storage?: { open: jest.Mock };
      invoices?: {
        listSelect?: jest.Mock;
        issueForApprovedPayment?: jest.Mock;
        renderPdfForPayment?: jest.Mock;
      };
      discountCodes?: {
        resolveForPayment?: jest.Mock;
        reserveAndAttach?: jest.Mock;
        applyOnApprove?: jest.Mock;
        releaseOnReject?: jest.Mock;
        validateForTenant?: jest.Mock;
        findActiveRenewalQuote?: jest.Mock;
      };
    },
  ) {
    const context = new ContextService();
    const cache = { invalidate: jest.fn() };
    const auditLog = extras?.auditLog ?? {
      log: jest.fn().mockResolvedValue(undefined),
    };
    const mail = extras?.mail ?? {
      sendSubscriptionPaymentSubmitted: jest.fn().mockResolvedValue(true),
      sendSubscriptionApproved: jest.fn().mockResolvedValue(true),
      sendSubscriptionRejected: jest.fn().mockResolvedValue(true),
    };
    const storage = extras?.storage ?? { open: jest.fn() };
    const invoices = extras?.invoices ?? {
      listSelect: jest.fn().mockReturnValue({
        id: true,
        invoiceNumber: true,
        status: true,
        documentType: true,
        issuedAt: true,
      }),
      issueForApprovedPayment: jest.fn().mockResolvedValue({
        id: 'inv-1',
        invoiceNumber: 'CUAD-2026-000001',
      }),
      renderPdfForPayment: jest.fn().mockResolvedValue({
        buffer: Buffer.from('%PDF-test'),
        filename: 'CUAD-2026-000001.pdf',
      }),
    };
    const discountCodes = extras?.discountCodes ?? {
      resolveForPayment: jest.fn().mockResolvedValue(null),
      reserveAndAttach: jest.fn().mockResolvedValue(undefined),
      applyOnApprove: jest.fn().mockResolvedValue(undefined),
      releaseOnReject: jest.fn().mockResolvedValue(undefined),
      validateForTenant: jest.fn(),
      findActiveRenewalQuote: jest.fn().mockResolvedValue(null),
    };
    const prismaWithTx = prisma as {
      $transaction?: jest.Mock;
    };
    if (!prismaWithTx.$transaction) {
      prismaWithTx.$transaction = jest.fn(
        async (fn: (client: unknown) => Promise<unknown>) => fn(prisma),
      );
    }
    const service = new SubscriptionPaymentService(
      prisma as never,
      context,
      cache as never,
      auditLog as never,
      mail as never,
      storage as never,
      invoices as never,
      discountCodes as never,
    );
    return {
      service,
      context,
      cache,
      auditLog,
      mail,
      storage,
      invoices,
      discountCodes,
    };
  }

  function basePlan() {
    return {
      id: planId,
      isActive: true,
      amount: 2900,
      annualAmount: 29000,
      name: 'negocio',
      label: 'Negocio',
    };
  }

  it('creates an annual payment using the annual plan amount', async () => {
    const prisma = {
      plan: { findUnique: jest.fn().mockResolvedValue(basePlan()) },
      subscriptionPayment: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(async ({ data }) => ({
          id: paymentId,
          ...data,
        })),
      },
      organization: {
        findUnique: jest.fn().mockResolvedValue({ id: orgId, name: 'Acme' }),
      },
      user: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const { service, context, auditLog } = createService(prisma);

    await context.run({ organizationId: orgId }, async () => {
      const payment = await service.create(
        {
          planId,
          method: 'cash_usd',
          billingInterval: 'annual',
        },
        userId,
      );
      expect(payment.amountUsd).toBe(290);
      expect(payment.billingInterval).toBe('annual');
    });

    expect(auditLog.log).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: orgId,
        userId,
        action: 'CREATE_SUBSCRIPTION_PAYMENT',
        entity: 'SubscriptionPayment',
        entityId: paymentId,
        metadata: expect.objectContaining({
          planId,
          billingInterval: 'annual',
          amountUsd: 290,
        }),
      }),
    );
  });

  it('rejects a new payment when the organization already has a pending request', async () => {
    const prisma = {
      plan: { findUnique: jest.fn().mockResolvedValue(basePlan()) },
      subscriptionPayment: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: paymentId, status: 'pending' }),
        create: jest.fn(),
      },
    };
    const { service, context } = createService(prisma);

    await context.run({ organizationId: orgId }, async () => {
      await expect(
        service.create({ planId, method: 'cash_usd' }, userId),
      ).rejects.toBeInstanceOf(ConflictException);
    });
    expect(prisma.subscriptionPayment.create).not.toHaveBeenCalled();
  });

  it('does not roll back a submitted payment when admin notification email fails', async () => {
    const prisma = {
      plan: { findUnique: jest.fn().mockResolvedValue(basePlan()) },
      subscriptionPayment: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(async ({ data }) => ({
          id: paymentId,
          ...data,
        })),
      },
      organization: {
        findUnique: jest.fn().mockResolvedValue({ id: orgId, name: 'Acme' }),
      },
      user: {
        findMany: jest.fn().mockResolvedValue([{ email: 'admin@cuadra.app' }]),
      },
    };
    const mail = {
      sendSubscriptionPaymentSubmitted: jest
        .fn()
        .mockRejectedValue(new Error('smtp down')),
    };
    const { service, context } = createService(prisma, { mail });

    await context.run({ organizationId: orgId }, async () => {
      const payment = await service.create(
        { planId, method: 'cash_usd' },
        userId,
      );
      expect(payment.id).toBe(paymentId);
    });
    expect(mail.sendSubscriptionPaymentSubmitted).toHaveBeenCalled();
  });

  it('extends an approved annual payment by 365 days', async () => {
    const now = Date.now();
    const tx = {
      subscriptionPayment: {
        update: jest
          .fn()
          .mockResolvedValue({ id: paymentId, status: 'approved' }),
      },
      organization: {
        findUnique: jest.fn().mockResolvedValue({
          subscriptionStatus: SUBSCRIPTION_STATUS.TRIALING,
          subscriptionExpiresAt: new Date(now + 5 * 86400000),
        }),
        update: jest.fn().mockResolvedValue({
          subscriptionExpiresAt: new Date(now + 370 * 86400000),
        }),
      },
    };
    const prisma = {
      subscriptionPayment: {
        findUnique: jest.fn().mockResolvedValue({
          id: paymentId,
          status: 'pending',
          organizationId: orgId,
          planId,
          billingInterval: 'annual',
          amountUsd: 290,
          method: 'cash_usd',
          reference: null,
          plan: { label: 'Negocio' },
          organization: { name: 'Acme' },
        }),
      },
      userOrganization: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(
        async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
      ),
    };
    const { service, cache, auditLog, invoices } = createService(prisma);

    await service.review(paymentId, { status: 'approved' }, reviewerId);
    expect(invoices.issueForApprovedPayment).toHaveBeenCalled();

    const update = tx.organization.update.mock.calls[0][0];
    const expiresAt = update.data.subscriptionExpiresAt as Date;
    const days = (expiresAt.getTime() - (now + 5 * 86400000)) / 86400000;
    expect(Math.round(days)).toBe(365);
    expect(update.data.billingInterval).toBe('annual');
    expect(update.data.subscriptionStatus).toBe(SUBSCRIPTION_STATUS.ACTIVE);
    expect(cache.invalidate).toHaveBeenCalledWith(orgId);
    expect(auditLog.log).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: orgId,
        userId: reviewerId,
        action: 'APPROVE_SUBSCRIPTION_PAYMENT',
        entity: 'SubscriptionPayment',
        entityId: paymentId,
        metadata: expect.objectContaining({
          planId,
          billingInterval: 'annual',
          amountUsd: 290,
        }),
      }),
    );
  });

  it('stores rejection notes and writes a reject audit entry', async () => {
    const tx = {
      subscriptionPayment: {
        update: jest.fn().mockResolvedValue({
          id: paymentId,
          status: 'rejected',
          notes: 'Referencia ilegible',
        }),
      },
    };
    const prisma = {
      subscriptionPayment: {
        findUnique: jest.fn().mockResolvedValue({
          id: paymentId,
          status: 'pending',
          organizationId: orgId,
          planId,
          billingInterval: 'monthly',
          amountUsd: 29,
          plan: { label: 'Negocio' },
          organization: { name: 'Acme' },
        }),
      },
      userOrganization: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(
        async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
      ),
    };
    const { service, auditLog, mail } = createService(prisma);

    const result = await service.review(
      paymentId,
      { status: 'rejected', notes: 'Referencia ilegible' },
      reviewerId,
    );

    expect(tx.subscriptionPayment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'rejected',
          notes: 'Referencia ilegible',
        }),
      }),
    );
    expect(result.status).toBe('rejected');
    expect(auditLog.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'REJECT_SUBSCRIPTION_PAYMENT',
        metadata: expect.objectContaining({
          notes: 'Referencia ilegible',
        }),
      }),
    );
    expect(mail.sendSubscriptionRejected).not.toHaveBeenCalled();
  });

  it('opens a stored proof for platform admin review', async () => {
    const stream = Readable.from(['proof']);
    const prisma = {
      subscriptionPayment: {
        findUnique: jest.fn().mockResolvedValue({
          id: paymentId,
          proofImage: '/api/uploads/proof-1.jpg',
        }),
      },
    };
    const storage = {
      open: jest.fn().mockResolvedValue({
        stream,
        contentType: 'image/jpeg',
      }),
    };
    const { service } = createService(prisma, { storage });

    const opened = await service.openAdminProof(paymentId);
    expect(storage.open).toHaveBeenCalledWith('proof-1.jpg');
    expect(opened.contentType).toBe('image/jpeg');
    expect(opened.filename).toBe('proof-1.jpg');
  });

  it('rejects admin proof access when the payment has no proof file', async () => {
    const prisma = {
      subscriptionPayment: {
        findUnique: jest.fn().mockResolvedValue({
          id: paymentId,
          proofImage: null,
        }),
      },
    };
    const { service } = createService(prisma);

    await expect(service.openAdminProof(paymentId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('stores the discounted final amount when a valid code is applied', async () => {
    const prisma = {
      plan: { findUnique: jest.fn().mockResolvedValue(basePlan()) },
      subscriptionPayment: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(async ({ data }) => ({
          id: paymentId,
          ...data,
        })),
      },
      organization: {
        findUnique: jest.fn().mockResolvedValue({ id: orgId, name: 'Acme' }),
      },
      user: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const { service, context, discountCodes } = createService(prisma, {
      discountCodes: {
        resolveForPayment: jest.fn().mockResolvedValue({
          code: 'AMIGO50',
          type: 'PERCENTAGE',
          value: 50,
          originalAmountCents: 2900,
          discountAmountCents: 1450,
          finalAmountCents: 1450,
          isCourtesy: false,
          duration: 'ONCE',
          durationCycles: null,
          cycleNumber: 1,
          consumesQuota: true,
          discountCodeId: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
        }),
        reserveAndAttach: jest.fn().mockResolvedValue(undefined),
      },
    });

    await context.run({ organizationId: orgId }, async () => {
      const payment = await service.create(
        { planId, method: 'cash_usd', discountCode: 'AMIGO50' },
        userId,
      );
      expect(payment.amountUsd).toBe(14.5);
      expect(payment.discountCodeSnapshot).toBe('AMIGO50');
    });
    expect(discountCodes.reserveAndAttach).toHaveBeenCalled();
  });

  it('requires courtesy when a code brings the total to zero', async () => {
    const prisma = {
      plan: { findUnique: jest.fn().mockResolvedValue(basePlan()) },
      subscriptionPayment: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(async ({ data }) => ({
          id: paymentId,
          ...data,
        })),
      },
      organization: {
        findUnique: jest.fn().mockResolvedValue({ id: orgId, name: 'Acme' }),
      },
      user: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const quote = {
      code: 'CORTESIA',
      type: 'PERCENTAGE',
      value: 100,
      originalAmountCents: 2900,
      discountAmountCents: 2900,
      finalAmountCents: 0,
      isCourtesy: true,
      duration: 'ONCE',
      durationCycles: null,
      cycleNumber: 1,
      consumesQuota: true,
      discountCodeId: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
    };
    const { service, context } = createService(prisma, {
      discountCodes: {
        resolveForPayment: jest.fn().mockResolvedValue(quote),
        reserveAndAttach: jest.fn().mockResolvedValue(undefined),
      },
    });

    await context.run({ organizationId: orgId }, async () => {
      await expect(
        service.create(
          { planId, method: 'cash_usd', discountCode: 'CORTESIA' },
          userId,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      const payment = await service.create(
        { planId, method: 'courtesy', discountCode: 'CORTESIA' },
        userId,
      );
      expect(payment.method).toBe('courtesy');
      expect(payment.amountUsd).toBe(0);
      expect(payment.status).toBe('pending');
    });
  });

  it('rejects incomplete Pago Móvil submissions', async () => {
    const prisma = {
      plan: { findUnique: jest.fn().mockResolvedValue(basePlan()) },
      subscriptionPayment: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    const { service, context } = createService(prisma);

    await context.run({ organizationId: orgId }, async () => {
      await expect(
        service.create(
          { planId, method: 'pago_movil', reference: '123' },
          userId,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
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
      { log: jest.fn() } as never,
      { send: jest.fn() } as never,
      { open: jest.fn() } as never,
      { listSelect: jest.fn() } as never,
      { resolveForPayment: jest.fn() } as never,
    );

    await expect(service.getActivePlans()).resolves.toEqual({ data: plans });
    expect(prisma.plan.findMany).toHaveBeenCalledWith({
      where: {
        isActive: true,
        deletedAt: null,
        name: { notIn: ['empresarial', 'enterprise'] },
      },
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
        maxCashRegisters: true,
        features: true,
        isActive: true,
      },
    });
  });
});

describe('SubscriptionPaymentService.findAllAdmin filters', () => {
  const adminInclude = {
    plan: {
      select: {
        id: true,
        name: true,
        label: true,
        amount: true,
        annualAmount: true,
      },
    },
    organization: {
      select: {
        id: true,
        name: true,
        slug: true,
        fiscalName: true,
        taxId: true,
        fiscalAddress: true,
        billingEmail: true,
      },
    },
    reviewer: { select: { id: true, firstName: true, lastName: true } },
    invoice: {
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        documentType: true,
        issuedAt: true,
      },
    },
  };

  function createAdminService() {
    const prisma = {
      subscriptionPayment: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const context = new ContextService();
    const invoices = {
      listSelect: jest.fn().mockReturnValue({
        id: true,
        invoiceNumber: true,
        status: true,
        documentType: true,
        issuedAt: true,
      }),
    };
    const service = new SubscriptionPaymentService(
      prisma as never,
      context,
      { invalidate: jest.fn() } as never,
      { log: jest.fn() } as never,
      { send: jest.fn() } as never,
      { open: jest.fn() } as never,
      invoices as never,
      { resolveForPayment: jest.fn() } as never,
    );
    return { service, prisma, invoices };
  }

  it('filters by status and orders newest first', async () => {
    const { service, prisma } = createAdminService();

    await service.findAllAdmin({ status: 'approved' });

    expect(prisma.subscriptionPayment.findMany).toHaveBeenCalledWith({
      where: { status: 'approved' },
      orderBy: { createdAt: 'desc' },
      include: adminInclude,
    });
  });

  it('filters by plan slug including legacy aliases', async () => {
    const { service, prisma } = createAdminService();

    await service.findAllAdmin({ planSlug: 'negocio' });

    expect(prisma.subscriptionPayment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          plan: {
            name: { in: expect.arrayContaining(['negocio', 'starter']) },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    );
  });

  it('filters by planId when provided', async () => {
    const { service, prisma } = createAdminService();
    const planId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

    await service.findAllAdmin({ planId, planSlug: 'basico' });

    expect(prisma.subscriptionPayment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { planId },
      }),
    );
  });

  it('applies an inclusive America/Caracas date range on createdAt', async () => {
    const { service, prisma } = createAdminService();

    await service.findAllAdmin({
      dateFrom: '2026-12-01',
      dateTo: '2026-12-01',
    });

    expect(prisma.subscriptionPayment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          createdAt: {
            gte: new Date('2026-12-01T00:00:00-04:00'),
            lt: new Date('2026-12-02T00:00:00-04:00'),
          },
        },
      }),
    );
  });

  it('rejects an inverted date range', async () => {
    const { service } = createAdminService();

    await expect(
      service.findAllAdmin({ dateFrom: '2026-12-10', dateTo: '2026-12-01' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('paginates filtered results when page or limit is provided', async () => {
    const { service, prisma } = createAdminService();
    prisma.subscriptionPayment.findMany.mockResolvedValue([{ id: 'pay-1' }]);
    prisma.subscriptionPayment.count.mockResolvedValue(21);

    await expect(
      service.findAllAdmin({ status: 'pending', page: 2, limit: 20 }),
    ).resolves.toEqual({
      data: [{ id: 'pay-1' }],
      total: 21,
      page: 2,
      limit: 20,
    });

    expect(prisma.subscriptionPayment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'pending' },
        skip: 20,
        take: 20,
        orderBy: { createdAt: 'desc' },
      }),
    );
  });
});
