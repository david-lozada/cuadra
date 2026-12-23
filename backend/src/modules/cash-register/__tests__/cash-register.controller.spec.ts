import { Reflector } from '@nestjs/core';
import {
  MIN_ORG_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { CashRegisterController } from '../cash-register.controller';

describe('CashRegisterController RBAC', () => {
  const reflector = new Reflector();

  function minOrgLevel(
    handler: (...args: never[]) => unknown,
  ): number | undefined {
    return reflector.get<number>(MIN_ORG_LEVEL_KEY, handler);
  }

  test('POS list, own session, open, and close stay at employee', () => {
    expect(minOrgLevel(CashRegisterController.prototype.findAll)).toBe(
      ROLE_LEVEL.employee,
    );
    expect(minOrgLevel(CashRegisterController.prototype.myActiveSession)).toBe(
      ROLE_LEVEL.employee,
    );
    expect(minOrgLevel(CashRegisterController.prototype.open)).toBe(
      ROLE_LEVEL.employee,
    );
    expect(minOrgLevel(CashRegisterController.prototype.close)).toBe(
      ROLE_LEVEL.employee,
    );
  });

  test('admin session listing and register detail require manager', () => {
    expect(minOrgLevel(CashRegisterController.prototype.findSessions)).toBe(
      ROLE_LEVEL.manager,
    );
    expect(minOrgLevel(CashRegisterController.prototype.findOne)).toBe(
      ROLE_LEVEL.manager,
    );
  });

  test('create and update stay at manager; delete stays at executive', () => {
    expect(minOrgLevel(CashRegisterController.prototype.create)).toBe(
      ROLE_LEVEL.manager,
    );
    expect(minOrgLevel(CashRegisterController.prototype.update)).toBe(
      ROLE_LEVEL.manager,
    );
    expect(minOrgLevel(CashRegisterController.prototype.remove)).toBe(
      ROLE_LEVEL.executive,
    );
  });
});
