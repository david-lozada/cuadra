import { Reflector } from '@nestjs/core';
import {
  MIN_LEVEL_KEY,
  MIN_ORG_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { PaymentsController } from '../../payments/payments.controller';
import { SubscriptionPaymentController } from '../subscription-payment.controller';
import { SubscriptionPaymentService } from '../subscription-payment.service';

describe('SubscriptionPaymentController RBAC', () => {
  const reflector = new Reflector();

  function minOrgLevel(
    handler: (...args: never[]) => unknown,
  ): number | undefined {
    return reflector.get<number>(MIN_ORG_LEVEL_KEY, handler);
  }

  function minLevel(
    handler: (...args: never[]) => unknown,
  ): number | undefined {
    return reflector.get<number>(MIN_LEVEL_KEY, handler);
  }

  test('GET /subscription-payments/plans is executive-only', () => {
    expect(minOrgLevel(SubscriptionPaymentController.prototype.getPlans)).toBe(
      ROLE_LEVEL.executive,
    );
  });

  test('GET /subscription-payments/config is executive-only', () => {
    expect(minOrgLevel(SubscriptionPaymentController.prototype.getConfig)).toBe(
      ROLE_LEVEL.executive,
    );
  });

  test('GET /subscription-payments is executive-only', () => {
    expect(minOrgLevel(SubscriptionPaymentController.prototype.findAll)).toBe(
      ROLE_LEVEL.executive,
    );
  });

  test('GET /subscription-payments/fiscal-profile is executive-only', () => {
    expect(
      minOrgLevel(SubscriptionPaymentController.prototype.getFiscalProfile),
    ).toBe(ROLE_LEVEL.executive);
  });

  test('PATCH /subscription-payments/fiscal-profile is executive-only', () => {
    expect(
      minOrgLevel(SubscriptionPaymentController.prototype.updateFiscalProfile),
    ).toBe(ROLE_LEVEL.executive);
  });

  test('POST /subscription-payments/validate-discount is executive-only', () => {
    expect(
      minOrgLevel(SubscriptionPaymentController.prototype.validateDiscount),
    ).toBe(ROLE_LEVEL.executive);
  });

  test('GET /subscription-payments/active-discount is executive-only', () => {
    expect(
      minOrgLevel(SubscriptionPaymentController.prototype.getActiveDiscount),
    ).toBe(ROLE_LEVEL.executive);
  });

  test('POST /subscription-payments is executive-only', () => {
    expect(minOrgLevel(SubscriptionPaymentController.prototype.create)).toBe(
      ROLE_LEVEL.executive,
    );
  });

  test('GET /subscription-payments/admin stays platform admin', () => {
    expect(minLevel(SubscriptionPaymentController.prototype.findAllAdmin)).toBe(
      ROLE_LEVEL.admin,
    );
    expect(
      minOrgLevel(SubscriptionPaymentController.prototype.findAllAdmin),
    ).toBeUndefined();
  });

  test('GET /subscription-payments/admin/:id/proof stays platform admin', () => {
    expect(
      minLevel(SubscriptionPaymentController.prototype.serveAdminProof),
    ).toBe(ROLE_LEVEL.admin);
    expect(
      minOrgLevel(SubscriptionPaymentController.prototype.serveAdminProof),
    ).toBeUndefined();
  });

  test('PATCH /subscription-payments/:id/review stays platform admin', () => {
    expect(minLevel(SubscriptionPaymentController.prototype.review)).toBe(
      ROLE_LEVEL.admin,
    );
    expect(
      minOrgLevel(SubscriptionPaymentController.prototype.review),
    ).toBeUndefined();
  });

  test('POST /payments/create-checkout-session is executive-only', () => {
    expect(
      minOrgLevel(PaymentsController.prototype.createCheckoutSession),
    ).toBe(ROLE_LEVEL.executive);
  });
});

describe('SubscriptionPaymentController.getPlans', () => {
  test('returns the active plans envelope from the service', async () => {
    const plans = [
      {
        id: 'plan-1',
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
    const service = {
      getActivePlans: jest.fn().mockResolvedValue({ data: plans }),
    };
    const controller = new SubscriptionPaymentController(
      service as unknown as SubscriptionPaymentService,
      {} as never,
    );

    await expect(controller.getPlans()).resolves.toEqual({ data: plans });
    expect(service.getActivePlans).toHaveBeenCalledTimes(1);
  });
});

describe('SubscriptionPaymentController.findAllAdmin', () => {
  test('forwards status, plan, and date filters to the service', async () => {
    const service = {
      findAllAdmin: jest.fn().mockResolvedValue([]),
    };
    const controller = new SubscriptionPaymentController(
      service as unknown as SubscriptionPaymentService,
      {} as never,
    );
    const query = {
      status: 'rejected' as const,
      planSlug: 'profesional' as const,
      dateFrom: '2026-12-01',
      dateTo: '2026-12-31',
    };

    await expect(controller.findAllAdmin(query)).resolves.toEqual([]);
    expect(service.findAllAdmin).toHaveBeenCalledWith(query);
  });
});
