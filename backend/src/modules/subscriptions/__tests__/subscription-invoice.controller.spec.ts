import { Reflector } from '@nestjs/core';
import {
  MIN_LEVEL_KEY,
  MIN_ORG_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { SubscriptionInvoiceController } from '../subscription-invoice.controller';

describe('SubscriptionInvoiceController RBAC', () => {
  const reflector = new Reflector();

  test('GET /subscription-invoices/:id/pdf is executive-only', () => {
    expect(
      reflector.get<number>(
        MIN_ORG_LEVEL_KEY,
        SubscriptionInvoiceController.prototype.downloadPdf,
      ),
    ).toBe(ROLE_LEVEL.executive);
  });

  test('GET /subscription-invoices/admin/:id/pdf stays platform admin', () => {
    expect(
      reflector.get<number>(
        MIN_LEVEL_KEY,
        SubscriptionInvoiceController.prototype.downloadAdminPdf,
      ),
    ).toBe(ROLE_LEVEL.admin);
    expect(
      reflector.get<number>(
        MIN_ORG_LEVEL_KEY,
        SubscriptionInvoiceController.prototype.downloadAdminPdf,
      ),
    ).toBeUndefined();
  });
});
