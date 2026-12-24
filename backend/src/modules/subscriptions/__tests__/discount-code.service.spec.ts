import { BadRequestException, ConflictException } from '@nestjs/common';
import { DiscountCodeService } from '../discount-code.service';
import { DISCOUNT_INVALID_MESSAGE } from '../discount-code.constants';

describe('DiscountCodeService', () => {
  const orgId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const planId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const codeId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const paymentId = 'dddddddd-dddd-dddd-dddd-dddddddddddd';

  function baseCode(overrides: Record<string, unknown> = {}) {
    return {
      id: codeId,
      code: 'AMIGO50',
      type: 'PERCENTAGE',
      value: 50,
      applicableIntervals: [],
      duration: 'ONCE',
      durationCycles: null,
      maxRedemptions: 10,
      maxPerOrg: 1,
      reservedCount: 0,
      redeemedCount: 0,
      startsAt: null,
      expiresAt: null,
      isActive: true,
      plans: [],
      ...overrides,
    };
  }

  function createService(prisma: unknown) {
    return new DiscountCodeService(prisma as never);
  }

  it('calculates a percentage discount in integer cents', () => {
    const service = createService({});
    expect(service.calculateDiscount('PERCENTAGE', 50, 2900)).toEqual({
      discountAmountCents: 1450,
      finalAmountCents: 1450,
      isCourtesy: false,
    });
  });

  it('clamps a fixed USD discount so the final amount never goes below zero', () => {
    const service = createService({});
    expect(service.calculateDiscount('FIXED_USD', 5000, 2900)).toEqual({
      discountAmountCents: 2900,
      finalAmountCents: 0,
      isCourtesy: true,
    });
  });

  it('treats a 100% percentage as courtesy', () => {
    const service = createService({});
    expect(service.calculateDiscount('PERCENTAGE', 100, 1200)).toEqual({
      discountAmountCents: 1200,
      finalAmountCents: 0,
      isCourtesy: true,
    });
  });

  it('returns a generic invalid error when the code does not exist', async () => {
    const prisma = {
      discountCode: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const service = createService(prisma);

    await expect(
      service.validateForTenant({
        organizationId: orgId,
        code: 'missing',
        planId,
        billingInterval: 'monthly',
        originalAmountCents: 2900,
        planName: 'negocio',
      }),
    ).rejects.toMatchObject({
      response: { message: DISCOUNT_INVALID_MESSAGE },
    });
  });

  it('rejects a code that does not apply to the selected plan by canonical name', async () => {
    const prisma = {
      discountCode: {
        findUnique: jest.fn().mockResolvedValue(
          baseCode({
            plans: [
              {
                planId: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
                plan: {
                  id: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
                  name: 'basico',
                },
              },
            ],
          }),
        ),
      },
      discountRedemption: { count: jest.fn().mockResolvedValue(0) },
    };
    const service = createService(prisma);

    await expect(
      service.validateForTenant({
        organizationId: orgId,
        code: 'AMIGO50',
        planId,
        billingInterval: 'monthly',
        originalAmountCents: 2900,
        planName: 'starter',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows a restricted code when the tenant plan is a legacy alias of the canonical name', async () => {
    const prisma = {
      discountCode: {
        findUnique: jest.fn().mockResolvedValue(
          baseCode({
            plans: [{ planId, plan: { id: planId, name: 'negocio' } }],
          }),
        ),
      },
      discountRedemption: { count: jest.fn().mockResolvedValue(0) },
    };
    const service = createService(prisma);

    await expect(
      service.validateForTenant({
        organizationId: orgId,
        code: 'amigo50',
        planId: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
        billingInterval: 'annual',
        originalAmountCents: 29000,
        planName: 'starter',
      }),
    ).resolves.toMatchObject({
      code: 'AMIGO50',
      discountAmountCents: 14500,
      finalAmountCents: 14500,
    });
  });

  it('rejects a monthly-only code on annual billing', async () => {
    const prisma = {
      discountCode: {
        findUnique: jest
          .fn()
          .mockResolvedValue(baseCode({ applicableIntervals: ['monthly'] })),
      },
      discountRedemption: { count: jest.fn().mockResolvedValue(0) },
    };
    const service = createService(prisma);

    await expect(
      service.validateForTenant({
        organizationId: orgId,
        code: 'AMIGO50',
        planId,
        billingInterval: 'annual',
        originalAmountCents: 29000,
        planName: 'negocio',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('enforces maxPerOrg using applied redemptions', async () => {
    const prisma = {
      discountCode: {
        findUnique: jest.fn().mockResolvedValue(baseCode({ maxPerOrg: 1 })),
      },
      discountRedemption: {
        count: jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(0),
      },
    };
    const service = createService(prisma);

    await expect(
      service.validateForTenant({
        organizationId: orgId,
        code: 'AMIGO50',
        planId,
        originalAmountCents: 2900,
        planName: 'negocio',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('enforces the global reserved + redeemed cap', async () => {
    const prisma = {
      discountCode: {
        findUnique: jest
          .fn()
          .mockResolvedValue(
            baseCode({ maxRedemptions: 2, reservedCount: 1, redeemedCount: 1 }),
          ),
      },
      discountRedemption: { count: jest.fn().mockResolvedValue(0) },
    };
    const service = createService(prisma);

    await expect(
      service.validateForTenant({
        organizationId: orgId,
        code: 'AMIGO50',
        planId,
        originalAmountCents: 2900,
        planName: 'negocio',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('reserves quota with a conditional update and creates a RESERVED redemption', async () => {
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      discountRedemption: { create: jest.fn().mockResolvedValue({}) },
    };
    const service = createService({});

    await service.reserveAndAttach(tx as never, {
      quote: {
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
        discountCodeId: codeId,
      },
      organizationId: orgId,
      paymentId,
    });

    expect(tx.$executeRaw).toHaveBeenCalled();
    expect(tx.discountRedemption.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'RESERVED',
          paymentId,
          cycleNumber: 1,
        }),
      }),
    );
  });

  it('fails reservation when the atomic update matches no rows', async () => {
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(0),
      discountRedemption: { create: jest.fn() },
    };
    const service = createService({});

    await expect(
      service.reserveAndAttach(tx as never, {
        quote: {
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
          discountCodeId: codeId,
        },
        organizationId: orgId,
        paymentId,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.discountRedemption.create).not.toHaveBeenCalled();
  });

  it('applies a reserved redemption and releases it on reject', async () => {
    const redemption = {
      id: 'red-1',
      paymentId,
      discountCodeId: codeId,
      status: 'RESERVED',
      cycleNumber: 1,
    };
    const tx = {
      discountRedemption: {
        findUnique: jest.fn().mockResolvedValue(redemption),
        update: jest.fn().mockResolvedValue({}),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    const service = createService({});

    await service.applyOnApprove(tx as never, paymentId);
    expect(tx.discountRedemption.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'APPLIED' },
      }),
    );

    tx.discountRedemption.findUnique.mockResolvedValue(redemption);
    await service.releaseOnReject(tx as never, paymentId);
    expect(tx.discountRedemption.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'RELEASED' },
      }),
    );
  });

  it('auto-applies a repeating renewal within durationCycles without consuming quota', async () => {
    const prisma = {
      discountRedemption: {
        findFirst: jest.fn().mockResolvedValue({
          discountCode: baseCode({
            duration: 'REPEATING',
            durationCycles: 3,
          }),
        }),
        count: jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(0),
      },
      discountCode: {
        findUnique: jest
          .fn()
          .mockResolvedValue(
            baseCode({ duration: 'REPEATING', durationCycles: 3 }),
          ),
      },
    };
    const service = createService(prisma);

    await expect(
      service.resolveForPayment(prisma as never, {
        organizationId: orgId,
        planId,
        billingInterval: 'monthly',
        originalAmountCents: 2900,
        planName: 'negocio',
      }),
    ).resolves.toMatchObject({
      code: 'AMIGO50',
      cycleNumber: 2,
      consumesQuota: false,
      finalAmountCents: 1450,
    });
  });

  it('auto-applies a forever code on later renewals', async () => {
    const prisma = {
      discountRedemption: {
        findFirst: jest.fn().mockResolvedValue({
          discountCode: baseCode({ duration: 'FOREVER' }),
        }),
        count: jest.fn().mockResolvedValueOnce(4).mockResolvedValueOnce(0),
      },
      discountCode: {
        findUnique: jest
          .fn()
          .mockResolvedValue(baseCode({ duration: 'FOREVER' })),
      },
    };
    const service = createService(prisma);

    await expect(
      service.findActiveRenewalQuote({
        organizationId: orgId,
        planId,
        billingInterval: 'monthly',
        originalAmountCents: 2900,
        planName: 'negocio',
      }),
    ).resolves.toMatchObject({
      cycleNumber: 5,
      consumesQuota: false,
    });
  });
});
