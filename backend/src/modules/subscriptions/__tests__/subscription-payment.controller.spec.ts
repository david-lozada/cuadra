import { Reflector } from '@nestjs/core';
import {
  MIN_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { SubscriptionPaymentController } from '../subscription-payment.controller';

describe('SubscriptionPaymentController access', () => {
  const reflector = new Reflector();

  function minLevel(
    handler: (...args: never[]) => unknown,
  ): number | undefined {
    return reflector.get<number>(MIN_LEVEL_KEY, handler);
  }

  it('guards the platform admin payment queue with system admin level', () => {
    expect(minLevel(SubscriptionPaymentController.prototype.findAllAdmin)).toBe(
      ROLE_LEVEL.admin,
    );
  });

  it('guards platform admin proof viewing with system admin level', () => {
    expect(
      minLevel(SubscriptionPaymentController.prototype.serveAdminProof),
    ).toBe(ROLE_LEVEL.admin);
  });

  it('guards payment review with system admin level', () => {
    expect(minLevel(SubscriptionPaymentController.prototype.review)).toBe(
      ROLE_LEVEL.admin,
    );
  });
});
