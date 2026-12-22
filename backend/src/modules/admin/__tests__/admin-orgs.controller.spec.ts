import { AdminOrgsController } from '../admin-orgs.controller';
import { AdminService } from '../admin.service';
import { AdminApprovalsService } from '../admin-approvals.service';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const TARGET_USER_ID = '22222222-2222-4222-8222-222222222222';
const ACTOR_ID = '33333333-3333-4333-8333-333333333333';
const ROLE_ID = '44444444-4444-4444-8444-444444444444';
const OLD_ROLE_ID = '55555555-5555-4555-8555-555555555555';

describe('AdminOrgsController membership audit logs', () => {
  let controller: AdminOrgsController;
  let adminService: {
    removeUserFromOrg: jest.Mock;
    changeUserRole: jest.Mock;
    assignUserToOrg: jest.Mock;
  };
  let approvalsService: { log: jest.Mock };

  beforeEach(() => {
    adminService = {
      removeUserFromOrg: jest.fn(),
      changeUserRole: jest.fn(),
      assignUserToOrg: jest.fn(),
    };
    approvalsService = { log: jest.fn().mockResolvedValue({ id: 'log-1' }) };
    controller = new AdminOrgsController(
      adminService as unknown as AdminService,
      approvalsService as unknown as AdminApprovalsService,
    );
  });

  test('removeUser logs a valid UUID entityId and membership identifiers', async () => {
    adminService.removeUserFromOrg.mockResolvedValue({
      data: null,
      message: 'ADMIN.USER_REMOVED',
      oldMembership: {
        userId: TARGET_USER_ID,
        organizationId: ORG_ID,
        roleId: OLD_ROLE_ID,
      },
    });

    const result = await controller.removeUser(
      ORG_ID,
      TARGET_USER_ID,
      ACTOR_ID,
    );

    expect(result.message).toBe('ADMIN.USER_REMOVED');
    expect(approvalsService.log).toHaveBeenCalledTimes(1);
    const payload = approvalsService.log.mock.calls[0][0];
    expect(payload.entity).toBe('UserOrganization');
    expect(payload.entityId).toMatch(UUID_RE);
    expect(payload.entityId).toBe(TARGET_USER_ID);
    expect(payload.entityId).not.toContain('_');
    expect(payload.metadata).toEqual(
      expect.objectContaining({
        userId: TARGET_USER_ID,
        orgId: ORG_ID,
        targetUserId: TARGET_USER_ID,
        organizationId: ORG_ID,
      }),
    );
  });

  test('changeRole logs a valid UUID entityId and membership identifiers', async () => {
    adminService.changeUserRole.mockResolvedValue({
      data: { userId: TARGET_USER_ID, organizationId: ORG_ID, roleId: ROLE_ID },
      message: 'ADMIN.ROLE_CHANGED',
      oldRoleId: OLD_ROLE_ID,
    });

    const result = await controller.changeRole(
      ORG_ID,
      TARGET_USER_ID,
      ROLE_ID,
      ACTOR_ID,
      'admin',
    );

    expect(result.message).toBe('ADMIN.ROLE_CHANGED');
    expect(approvalsService.log).toHaveBeenCalledTimes(1);
    const payload = approvalsService.log.mock.calls[0][0];
    expect(payload.entity).toBe('UserOrganization');
    expect(payload.entityId).toMatch(UUID_RE);
    expect(payload.entityId).toBe(TARGET_USER_ID);
    expect(payload.entityId).not.toContain('_');
    expect(payload.metadata).toEqual(
      expect.objectContaining({
        userId: TARGET_USER_ID,
        orgId: ORG_ID,
        targetUserId: TARGET_USER_ID,
        organizationId: ORG_ID,
        newRoleId: ROLE_ID,
        oldRoleId: OLD_ROLE_ID,
      }),
    );
  });
});
