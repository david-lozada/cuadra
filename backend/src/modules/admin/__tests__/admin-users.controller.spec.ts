import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  MIN_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { AdminUsersController } from '../admin-users.controller';
import { AdminService } from '../admin.service';
import { AdminApprovalsService } from '../admin-approvals.service';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const TARGET_USER_ID = '22222222-2222-4222-8222-222222222222';
const ACTOR_ID = '33333333-3333-4333-8333-333333333333';

describe('AdminUsersController reset password', () => {
  const reflector = new Reflector();
  let controller: AdminUsersController;
  let adminService: { requestUserPasswordReset: jest.Mock };
  let approvalsService: { log: jest.Mock };

  beforeEach(() => {
    adminService = { requestUserPasswordReset: jest.fn() };
    approvalsService = { log: jest.fn().mockResolvedValue({ id: 'log-1' }) };
    controller = new AdminUsersController(
      adminService as unknown as AdminService,
      approvalsService as unknown as AdminApprovalsService,
    );
  });

  test('POST /admin/users/:id/reset-password requires admin level', () => {
    expect(
      reflector.get<number>(
        MIN_LEVEL_KEY,
        AdminUsersController.prototype.resetPassword,
      ),
    ).toBe(ROLE_LEVEL.admin);
  });

  test('blocks password reset during impersonation', async () => {
    await expect(
      controller.resetPassword(TARGET_USER_ID, ACTOR_ID, 'admin', 'session-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(adminService.requestUserPasswordReset).not.toHaveBeenCalled();
    expect(approvalsService.log).not.toHaveBeenCalled();
  });

  test('sends the reset email and logs a UUID entityId audit entry', async () => {
    adminService.requestUserPasswordReset.mockResolvedValue({
      data: {
        id: TARGET_USER_ID,
        userName: 'anap',
        email: 'ana@x.com',
      },
      message: 'ADMIN.PASSWORD_RESET_SENT',
    });

    const result = await controller.resetPassword(
      TARGET_USER_ID,
      ACTOR_ID,
      'admin',
    );

    expect(adminService.requestUserPasswordReset).toHaveBeenCalledWith(
      TARGET_USER_ID,
      'admin',
    );
    expect(result.message).toBe('ADMIN.PASSWORD_RESET_SENT');
    expect(approvalsService.log).toHaveBeenCalledTimes(1);
    const payload = approvalsService.log.mock.calls[0][0];
    expect(payload.action).toBe('RESET_USER_PASSWORD');
    expect(payload.entity).toBe('User');
    expect(payload.entityId).toBe(TARGET_USER_ID);
    expect(payload.entityId).toMatch(UUID_RE);
    expect(payload.performedById).toBe(ACTOR_ID);
    expect(payload.metadata).toEqual({
      userName: 'anap',
      email: 'ana@x.com',
    });
  });
});
