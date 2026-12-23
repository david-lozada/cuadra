import { Reflector } from '@nestjs/core';
import {
  MIN_ORG_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { SyncController } from '../sync.controller';

describe('SyncController RBAC', () => {
  const reflector = new Reflector();

  function minOrgLevel(
    handler: (...args: never[]) => unknown,
  ): number | undefined {
    return reflector.getAllAndOverride<number>(MIN_ORG_LEVEL_KEY, [
      handler,
      SyncController,
    ]);
  }

  test('offline POS pull and push stay at employee', () => {
    expect(minOrgLevel(SyncController.prototype.pull)).toBe(
      ROLE_LEVEL.employee,
    );
    expect(minOrgLevel(SyncController.prototype.push)).toBe(
      ROLE_LEVEL.employee,
    );
  });

  test('conflict listing and resolution require manager', () => {
    expect(minOrgLevel(SyncController.prototype.getConflicts)).toBe(
      ROLE_LEVEL.manager,
    );
    expect(minOrgLevel(SyncController.prototype.resolveConflict)).toBe(
      ROLE_LEVEL.manager,
    );
  });
});
