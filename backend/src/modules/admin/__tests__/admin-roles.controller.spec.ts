import { Reflector } from '@nestjs/core';
import {
  MIN_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';
import { AdminRolesController } from '../admin-roles.controller';
import { AdminService } from '../admin.service';

describe('AdminRolesController', () => {
  const reflector = new Reflector();

  test('GET /admin/roles is readable by platform admin', () => {
    expect(
      reflector.get<number>(
        MIN_LEVEL_KEY,
        AdminRolesController.prototype.findAll,
      ),
    ).toBe(ROLE_LEVEL.admin);
  });

  test('findAll returns the { data, total } catalog used by admin UIs', async () => {
    const catalog = {
      data: [
        {
          id: '44444444-4444-4444-8444-444444444444',
          name: 'Gerente',
          slug: 'manager',
          type: 'org',
        },
      ],
      total: 1,
    };
    const adminService = {
      findAllRoles: jest.fn().mockResolvedValue(catalog),
    };
    const controller = new AdminRolesController(
      adminService as unknown as AdminService,
    );

    await expect(controller.findAll()).resolves.toEqual(catalog);
    expect(adminService.findAllRoles).toHaveBeenCalledTimes(1);
  });
});
