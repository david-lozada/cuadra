import { Reflector } from '@nestjs/core';
import {
  MIN_ORG_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { AccountsPayableController } from '../accounts-payable.controller';
import { AccountsReceivableController } from '../../accounts-receivable/accounts-receivable.controller';

describe('AccountsPayableController RBAC', () => {
  const reflector = new Reflector();

  function minOrgLevel(
    handler: (...args: never[]) => unknown,
  ): number | undefined {
    return reflector.get<number>(MIN_ORG_LEVEL_KEY, handler);
  }

  test('GET /accounts-payable requires manager', () => {
    expect(minOrgLevel(AccountsPayableController.prototype.findAll)).toBe(
      ROLE_LEVEL.manager,
    );
  });

  test('GET /accounts-payable/:id requires manager', () => {
    expect(minOrgLevel(AccountsPayableController.prototype.findOne)).toBe(
      ROLE_LEVEL.manager,
    );
  });

  test('POST /accounts-payable/:id/payments requires manager', () => {
    expect(
      minOrgLevel(AccountsPayableController.prototype.registerPayment),
    ).toBe(ROLE_LEVEL.manager);
  });
});

describe('AccountsReceivableController RBAC', () => {
  const reflector = new Reflector();

  function minOrgLevel(
    handler: (...args: never[]) => unknown,
  ): number | undefined {
    return reflector.get<number>(MIN_ORG_LEVEL_KEY, handler);
  }

  test('employee can list, view, and record customer payments', () => {
    expect(minOrgLevel(AccountsReceivableController.prototype.findAll)).toBe(
      ROLE_LEVEL.employee,
    );
    expect(minOrgLevel(AccountsReceivableController.prototype.findOne)).toBe(
      ROLE_LEVEL.employee,
    );
    expect(
      minOrgLevel(AccountsReceivableController.prototype.registerPayment),
    ).toBe(ROLE_LEVEL.employee);
  });
});
