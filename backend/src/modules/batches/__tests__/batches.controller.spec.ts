import { Reflector } from '@nestjs/core';
import {
  MIN_ORG_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { BatchesController } from '../batches.controller';

describe('BatchesController RBAC', () => {
  const reflector = new Reflector();

  function minOrgLevel(
    handler: (...args: never[]) => unknown,
  ): number | undefined {
    return reflector.get<number>(MIN_ORG_LEVEL_KEY, handler);
  }

  test('POS and inventory reads stay at employee', () => {
    expect(minOrgLevel(BatchesController.prototype.findAll)).toBe(
      ROLE_LEVEL.employee,
    );
    expect(minOrgLevel(BatchesController.prototype.findOne)).toBe(
      ROLE_LEVEL.employee,
    );
  });

  test('writes stay at manager and delete stays at executive', () => {
    expect(minOrgLevel(BatchesController.prototype.create)).toBe(
      ROLE_LEVEL.manager,
    );
    expect(minOrgLevel(BatchesController.prototype.update)).toBe(
      ROLE_LEVEL.manager,
    );
    expect(minOrgLevel(BatchesController.prototype.remove)).toBe(
      ROLE_LEVEL.executive,
    );
  });
});
