import { Reflector } from '@nestjs/core';
import {
  MIN_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { AdminImpersonationController } from '../admin-impersonation.controller';
import { AdminUsersController } from '../../admin/admin-users.controller';

describe('AdminImpersonationController RBAC', () => {
  const reflector = new Reflector();

  function minLevel(
    handler: (...args: never[]) => unknown,
  ): number | undefined {
    return reflector.get<number>(MIN_LEVEL_KEY, handler);
  }

  test('support inbox endpoints allow platform support', () => {
    expect(minLevel(AdminImpersonationController.prototype.listGrants)).toBe(
      ROLE_LEVEL.support,
    );
    expect(minLevel(AdminImpersonationController.prototype.listRequests)).toBe(
      ROLE_LEVEL.support,
    );
    expect(minLevel(AdminImpersonationController.prototype.createRequest)).toBe(
      ROLE_LEVEL.support,
    );
    expect(minLevel(AdminImpersonationController.prototype.cancelRequest)).toBe(
      ROLE_LEVEL.support,
    );
    expect(minLevel(AdminImpersonationController.prototype.start)).toBe(
      ROLE_LEVEL.support,
    );
  });

  test('support can list tenant users for the inbox search', () => {
    expect(minLevel(AdminUsersController.prototype.findAll)).toBe(
      ROLE_LEVEL.support,
    );
  });
});
