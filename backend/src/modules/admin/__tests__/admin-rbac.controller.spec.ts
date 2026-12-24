import { Reflector } from '@nestjs/core';
import {
  MIN_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { AdminPlansController } from '../admin-plans.controller';
import { AdminOrgsController } from '../admin-orgs.controller';
import { AdminUsersController } from '../admin-users.controller';
import { AdminStaffController } from '../admin-staff.controller';
import { AdminInvitesController } from '../admin-invites.controller';
import { AdminDiscountCodesController } from '../admin-discount-codes.controller';

describe('Admin RBAC controller levels', () => {
  const reflector = new Reflector();

  function minLevel(
    handler: (...args: never[]) => unknown,
  ): number | undefined {
    return reflector.get<number>(MIN_LEVEL_KEY, handler);
  }

  describe('AdminPlansController', () => {
    test('GET /admin/plans is readable by admin', () => {
      expect(minLevel(AdminPlansController.prototype.findAll)).toBe(
        ROLE_LEVEL.admin,
      );
    });

    test('GET /admin/plans/:id is readable by admin', () => {
      expect(minLevel(AdminPlansController.prototype.findOne)).toBe(
        ROLE_LEVEL.admin,
      );
    });

    test('POST /admin/plans is master-only', () => {
      expect(minLevel(AdminPlansController.prototype.create)).toBe(
        ROLE_LEVEL.master,
      );
    });

    test('PATCH /admin/plans/:id is master-only', () => {
      expect(minLevel(AdminPlansController.prototype.update)).toBe(
        ROLE_LEVEL.master,
      );
    });

    test('DELETE /admin/plans/:id stays master-only', () => {
      expect(minLevel(AdminPlansController.prototype.remove)).toBe(
        ROLE_LEVEL.master,
      );
    });
  });

  describe('AdminDiscountCodesController', () => {
    test('GET /admin/discount-codes is readable by admin', () => {
      expect(minLevel(AdminDiscountCodesController.prototype.findAll)).toBe(
        ROLE_LEVEL.admin,
      );
    });

    test('POST /admin/discount-codes is master-only', () => {
      expect(minLevel(AdminDiscountCodesController.prototype.create)).toBe(
        ROLE_LEVEL.master,
      );
    });

    test('PATCH /admin/discount-codes/:id is master-only', () => {
      expect(minLevel(AdminDiscountCodesController.prototype.update)).toBe(
        ROLE_LEVEL.master,
      );
    });
  });

  describe('AdminOrgsController', () => {
    test('PATCH /admin/orgs/:id stays available to admin for non-suspension edits', () => {
      expect(minLevel(AdminOrgsController.prototype.update)).toBe(
        ROLE_LEVEL.admin,
      );
    });

    test('DELETE /admin/orgs/:id stays master-only', () => {
      expect(minLevel(AdminOrgsController.prototype.remove)).toBe(
        ROLE_LEVEL.master,
      );
    });

    test('POST /admin/orgs/:id/archive is available to admin', () => {
      expect(minLevel(AdminOrgsController.prototype.archive)).toBe(
        ROLE_LEVEL.admin,
      );
    });

    test('POST /admin/orgs/:id/restore is available to admin', () => {
      expect(minLevel(AdminOrgsController.prototype.restore)).toBe(
        ROLE_LEVEL.admin,
      );
    });

    test('DELETE /admin/orgs/:id/permanent is master-only', () => {
      expect(minLevel(AdminOrgsController.prototype.permanentRemove)).toBe(
        ROLE_LEVEL.master,
      );
    });
  });

  describe('AdminUsersController', () => {
    test('PATCH /admin/users/:id stays available to admin', () => {
      expect(minLevel(AdminUsersController.prototype.update)).toBe(
        ROLE_LEVEL.admin,
      );
    });

    test('DELETE /admin/users/:id stays master-only', () => {
      expect(minLevel(AdminUsersController.prototype.remove)).toBe(
        ROLE_LEVEL.master,
      );
    });

    test('DELETE /admin/users/:id/permanent is master-only', () => {
      expect(minLevel(AdminUsersController.prototype.permanentRemove)).toBe(
        ROLE_LEVEL.master,
      );
    });

    test('POST /admin/users/:id/archive is available to admin', () => {
      expect(minLevel(AdminUsersController.prototype.archive)).toBe(
        ROLE_LEVEL.admin,
      );
    });

    test('POST /admin/users/:id/restore is available to admin', () => {
      expect(minLevel(AdminUsersController.prototype.restore)).toBe(
        ROLE_LEVEL.admin,
      );
    });
  });

  describe('AdminStaffController', () => {
    test('PATCH /admin/staff/:id stays available to admin', () => {
      expect(minLevel(AdminStaffController.prototype.update)).toBe(
        ROLE_LEVEL.admin,
      );
    });

    test('DELETE /admin/staff/:id stays master-only', () => {
      expect(minLevel(AdminStaffController.prototype.remove)).toBe(
        ROLE_LEVEL.master,
      );
    });
  });

  describe('AdminInvitesController', () => {
    test('DELETE /admin/invites/:id stays master-only', () => {
      expect(minLevel(AdminInvitesController.prototype.remove)).toBe(
        ROLE_LEVEL.master,
      );
    });
  });
});
