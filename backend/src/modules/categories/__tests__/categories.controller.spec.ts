import { Reflector } from '@nestjs/core';
import {
  MIN_ORG_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { CategoriesController } from '../categories.controller';

describe('CategoriesController RBAC', () => {
  const reflector = new Reflector();

  function minOrgLevel(
    handler: (...args: never[]) => unknown,
  ): number | undefined {
    return reflector.get<number>(MIN_ORG_LEVEL_KEY, handler);
  }

  test('POS and inventory reads stay at employee', () => {
    expect(minOrgLevel(CategoriesController.prototype.findAll)).toBe(
      ROLE_LEVEL.employee,
    );
    expect(minOrgLevel(CategoriesController.prototype.findOne)).toBe(
      ROLE_LEVEL.employee,
    );
  });

  test('writes stay at manager and delete stays at executive', () => {
    expect(minOrgLevel(CategoriesController.prototype.create)).toBe(
      ROLE_LEVEL.manager,
    );
    expect(minOrgLevel(CategoriesController.prototype.update)).toBe(
      ROLE_LEVEL.manager,
    );
    expect(minOrgLevel(CategoriesController.prototype.remove)).toBe(
      ROLE_LEVEL.executive,
    );
  });
});
