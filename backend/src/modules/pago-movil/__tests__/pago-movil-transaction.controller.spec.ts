import { Reflector } from '@nestjs/core';
import {
  MIN_ORG_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { PagoMovilTransactionController } from '../pago-movil-transaction.controller';

describe('PagoMovilTransactionController RBAC', () => {
  const reflector = new Reflector();

  function minOrgLevel(
    handler: (...args: never[]) => unknown,
  ): number | undefined {
    return reflector.get<number>(MIN_ORG_LEVEL_KEY, handler);
  }

  test('transaction reads require manager', () => {
    expect(minOrgLevel(PagoMovilTransactionController.prototype.findAll)).toBe(
      ROLE_LEVEL.manager,
    );
    expect(minOrgLevel(PagoMovilTransactionController.prototype.findOne)).toBe(
      ROLE_LEVEL.manager,
    );
  });

  test('creating a ledger transaction requires manager', () => {
    expect(minOrgLevel(PagoMovilTransactionController.prototype.create)).toBe(
      ROLE_LEVEL.manager,
    );
  });

  test('review stays at manager', () => {
    expect(minOrgLevel(PagoMovilTransactionController.prototype.review)).toBe(
      ROLE_LEVEL.manager,
    );
  });
});
