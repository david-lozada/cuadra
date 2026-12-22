import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { AdminService } from '../admin.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { MailService } from '../../../shared/mail/mail.service';
import { OrgPlanCache } from '../../../shared/cache/org-plan-cache.service';
import { PasswordResetService } from '../../auth/password-reset.service';
import { setRoleLevels } from '../../../common/auth/role-hierarchy';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt');

describe('AdminService invites', () => {
  let service: AdminService;

  const mockPrisma = {
    invite: {
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    role: { findUnique: jest.fn(), findFirst: jest.fn() },
    organization: { findUnique: jest.fn(), update: jest.fn() },
    userOrganization: {
      count: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      deleteMany: jest.fn(),
    },
    refreshToken: { deleteMany: jest.fn() },
    passwordResetToken: { deleteMany: jest.fn() },
    assistantThread: { deleteMany: jest.fn() },
    generatedReport: { deleteMany: jest.fn() },
    supportAccessRequest: { deleteMany: jest.fn() },
    registerSession: { count: jest.fn() },
    registerSettlement: { count: jest.fn() },
    pagoMovilTransaction: { count: jest.fn() },
    subscriptionPayment: { count: jest.fn() },
    adminApproval: { count: jest.fn() },
    $transaction: jest.fn(),
    $executeRaw: jest.fn(),
  };

  const mockContext = { getCurrent: () => ({ organizationId: 'org-current' }) };
  const mockMail = { sendInviteEmail: jest.fn() };
  const mockOrgPlanCache = {
    invalidate: jest.fn(),
    invalidateMany: jest.fn(),
    get: jest.fn(),
    set: jest.fn(),
  };
  const mockPasswordReset = { issueForUser: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ContextService, useValue: mockContext },
        { provide: MailService, useValue: mockMail },
        { provide: OrgPlanCache, useValue: mockOrgPlanCache },
        { provide: PasswordResetService, useValue: mockPasswordReset },
      ],
    }).compile();

    service = module.get(AdminService);
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma),
    );
    mockPrisma.$executeRaw.mockResolvedValue(1);
  });

  describe('findAllInvites()', () => {
    test('lista sin filtrar por org activa y ordena por createdAt desc', async () => {
      const rows = [
        { id: '1', email: 'new@x.com', organizationId: 'org-other' },
        { id: '2', email: 'old@x.com', organizationId: 'org-current' },
      ];
      mockPrisma.invite.findMany.mockResolvedValue(rows);
      mockPrisma.invite.count.mockResolvedValue(2);

      const result = await service.findAllInvites(1, 20);

      expect(mockPrisma.invite.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 20,
          orderBy: { createdAt: 'desc' },
        }),
      );
      expect(mockPrisma.invite.findMany.mock.calls[0][0].where).toBeUndefined();
      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
    });
  });

  describe('findAllUsers()', () => {
    test('filtra por membresía de organización cuando hay organizationId', async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.user.count.mockResolvedValue(0);
      const orgId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

      await service.findAllUsers(1, 20, 'true', orgId);

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            isActive: true,
            archivedAt: null,
            kind: 'tenant',
            organizations: { some: { organizationId: orgId } },
          },
          orderBy: { updatedAt: 'desc' },
        }),
      );
    });

    test('no filtra por org cuando organizationId está ausente', async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.user.count.mockResolvedValue(0);

      await service.findAllUsers(1, 20, 'all');

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { archivedAt: null, kind: 'tenant' },
        }),
      );
    });

    test('filtra por nombre o correo cuando hay search', async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.user.count.mockResolvedValue(0);

      await service.findAllUsers(
        1,
        20,
        undefined,
        undefined,
        'active',
        'ana@example.com',
      );

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
            archivedAt: null,
            kind: 'tenant',
            AND: [
              {
                OR: [
                  {
                    firstName: {
                      contains: 'ana@example.com',
                      mode: 'insensitive',
                    },
                  },
                  {
                    lastName: {
                      contains: 'ana@example.com',
                      mode: 'insensitive',
                    },
                  },
                  {
                    email: { contains: 'ana@example.com', mode: 'insensitive' },
                  },
                  {
                    userName: {
                      contains: 'ana@example.com',
                      mode: 'insensitive',
                    },
                  },
                ],
              },
            ],
          }),
        }),
      );
    });

    test('exige que cada token del nombre coincida', async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.user.count.mockResolvedValue(0);

      await service.findAllUsers(
        1,
        20,
        undefined,
        undefined,
        'active',
        'Ana Pérez',
      );

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: [
              {
                OR: [
                  { firstName: { contains: 'Ana', mode: 'insensitive' } },
                  { lastName: { contains: 'Ana', mode: 'insensitive' } },
                  { email: { contains: 'Ana', mode: 'insensitive' } },
                  { userName: { contains: 'Ana', mode: 'insensitive' } },
                ],
              },
              {
                OR: [
                  { firstName: { contains: 'Pérez', mode: 'insensitive' } },
                  { lastName: { contains: 'Pérez', mode: 'insensitive' } },
                  { email: { contains: 'Pérez', mode: 'insensitive' } },
                  { userName: { contains: 'Pérez', mode: 'insensitive' } },
                ],
              },
            ],
          }),
        }),
      );
    });
  });

  describe('createUser()', () => {
    const executiveId = 'role-executive';
    const employeeId = 'role-employee';

    beforeEach(() => {
      setRoleLevels({
        master: 100,
        admin: 90,
        executive: 80,
        manager: 60,
        employee: 40,
      });
    });

    test('no usa un rol org como User.idRole', async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.role.findUnique.mockImplementation(
        ({ where }: { where: { id: string } }) => {
          if (where.id === executiveId) {
            return Promise.resolve({
              id: executiveId,
              slug: 'executive',
              type: 'org',
            });
          }
          return Promise.resolve(null);
        },
      );
      mockPrisma.role.findFirst.mockResolvedValue({
        id: employeeId,
        slug: 'employee',
        type: 'org',
      });
      mockPrisma.organization.findUnique.mockResolvedValue({ id: 'org-1' });
      (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockPrisma.user.create.mockResolvedValue({
        id: 'user-1',
        password: 'hashed',
        idRole: employeeId,
      });
      mockPrisma.userOrganization.create.mockResolvedValue({});

      await service.createUser(
        {
          firstName: 'Ana',
          lastName: 'Perez',
          userName: 'anap',
          email: 'ana@x.com',
          password: 'secret12',
          idRole: executiveId,
          organizationId: 'org-1',
          orgRoleId: executiveId,
        },
        'admin',
      );

      expect(mockPrisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ idRole: employeeId }),
        }),
      );
      expect(mockPrisma.userOrganization.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ roleId: executiveId }),
        }),
      );
    });

    const dto = {
      firstName: 'Ana',
      lastName: 'Perez',
      userName: 'anap',
      email: 'ana@x.com',
      password: 'secret12',
      idRole: executiveId,
      organizationId: 'org-1',
      orgRoleId: executiveId,
    };

    const existing = {
      id: 'user-1',
      isActive: false,
      currentOrganizationId: null,
      password: 'old',
      idRole: employeeId,
      role: { slug: 'employee' },
    };

    function stubAssignableOrgRole() {
      mockPrisma.role.findUnique.mockImplementation(
        ({ where }: { where: { id: string } }) => {
          if (where.id === executiveId) {
            return Promise.resolve({
              id: executiveId,
              slug: 'executive',
              type: 'org',
            });
          }
          return Promise.resolve(null);
        },
      );
      mockPrisma.role.findFirst.mockResolvedValue({
        id: employeeId,
        slug: 'employee',
        type: 'org',
      });
      mockPrisma.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        plan: null,
      });
    }

    test('reactiva un usuario inactivo en vez de rechazar', async () => {
      stubAssignableOrgRole();
      mockPrisma.user.findMany.mockResolvedValue([existing]);
      mockPrisma.userOrganization.findUnique.mockResolvedValue(null);
      (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockPrisma.user.update.mockResolvedValue(existing);
      mockPrisma.userOrganization.create.mockResolvedValue({});
      mockPrisma.user.findUnique.mockResolvedValue({
        ...existing,
        isActive: true,
        password: 'hashed',
        role: { slug: 'employee' },
      });

      const result = await service.createUser(dto, 'admin');

      expect(result.message).toBe('ADMIN.USER_CREATED');
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: existing.id },
          data: expect.objectContaining({
            isActive: true,
            password: 'hashed',
            deletedAt: null,
          }),
        }),
      );
      expect(mockPrisma.userOrganization.create).toHaveBeenCalled();
    });

    test('reasigna a la org un usuario activo sin membresía', async () => {
      stubAssignableOrgRole();
      const active = { ...existing, isActive: true };
      mockPrisma.user.findMany.mockResolvedValue([active]);
      mockPrisma.userOrganization.findUnique.mockResolvedValue(null);
      mockPrisma.user.update.mockResolvedValue(active);
      mockPrisma.userOrganization.create.mockResolvedValue({});
      mockPrisma.user.findUnique.mockResolvedValue({
        ...active,
        password: 'old',
        role: { slug: 'employee' },
      });

      const result = await service.createUser(dto, 'admin');

      expect(result.message).toBe('ADMIN.USER_CREATED');
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
      expect(bcrypt.hash).not.toHaveBeenCalled();
      expect(mockPrisma.userOrganization.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: active.id,
            organizationId: 'org-1',
          }),
        }),
      );
    });

    test('reutiliza un admin activo de plataforma vía staff', async () => {
      const active = { ...existing, isActive: true };
      mockPrisma.user.findMany.mockResolvedValue([active]);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'role-admin',
        slug: 'admin',
        type: 'system',
      });
      (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockPrisma.user.update.mockResolvedValue(active);
      mockPrisma.user.findUnique.mockResolvedValue({
        ...active,
        password: 'hashed',
        role: { slug: 'admin' },
      });

      mockPrisma.userOrganization.deleteMany.mockResolvedValue({ count: 0 });

      const result = await service.createStaff(
        {
          firstName: 'Ana',
          lastName: 'Perez',
          userName: 'anap',
          email: 'ana@x.com',
          password: 'secret12',
          idRole: 'role-admin',
        },
        'master',
      );

      expect(result.message).toBe('ADMIN.STAFF_CREATED');
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: active.id },
          data: expect.objectContaining({
            password: 'hashed',
            idRole: 'role-admin',
            isActive: true,
            kind: 'platform',
            currentOrganizationId: null,
          }),
        }),
      );
    });

    test('reactiva un admin inactivo sin volver a crear la cuenta', async () => {
      mockPrisma.user.findMany.mockResolvedValue([existing]);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'role-admin',
        slug: 'admin',
        type: 'system',
      });
      (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockPrisma.user.update.mockResolvedValue(existing);
      mockPrisma.user.findUnique.mockResolvedValue({
        ...existing,
        isActive: true,
        password: 'hashed',
        role: { slug: 'admin' },
      });

      mockPrisma.userOrganization.deleteMany.mockResolvedValue({ count: 0 });

      const result = await service.createStaff(
        {
          firstName: 'Ana',
          lastName: 'Perez',
          userName: 'anap',
          email: 'ana@x.com',
          password: 'secret12',
          idRole: 'role-admin',
        },
        'master',
      );

      expect(result.message).toBe('ADMIN.STAFF_CREATED');
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
      expect(mockPrisma.userOrganization.create).not.toHaveBeenCalled();
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: existing.id },
          data: expect.objectContaining({ isActive: true, deletedAt: null }),
        }),
      );
    });

    test('rechaza si el usuario activo ya es miembro de la org', async () => {
      stubAssignableOrgRole();
      const active = { ...existing, isActive: true };
      mockPrisma.user.findMany.mockResolvedValue([active]);
      mockPrisma.userOrganization.findUnique.mockResolvedValue({
        userId: active.id,
        organizationId: 'org-1',
      });

      await expect(service.createUser(dto, 'admin')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });

    test('admin no puede restaurar un master inactivo', async () => {
      mockPrisma.user.findMany.mockResolvedValue([
        {
          ...existing,
          idRole: 'role-master',
          role: { slug: 'master' },
        },
      ]);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: employeeId,
        slug: 'employee',
        type: 'org',
      });
      mockPrisma.role.findFirst.mockResolvedValue({
        id: employeeId,
        slug: 'employee',
        type: 'org',
      });

      await expect(
        service.createUser(
          {
            firstName: 'Ana',
            lastName: 'Perez',
            userName: 'anap',
            email: 'ana@x.com',
            password: 'secret12',
            idRole: employeeId,
          },
          'admin',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
      expect(bcrypt.hash).not.toHaveBeenCalled();
    });

    test('admin no puede restaurar otro admin inactivo', async () => {
      mockPrisma.user.findMany.mockResolvedValue([
        {
          ...existing,
          idRole: 'role-admin',
          role: { slug: 'admin' },
        },
      ]);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: employeeId,
        slug: 'employee',
        type: 'org',
      });
      mockPrisma.role.findFirst.mockResolvedValue({
        id: employeeId,
        slug: 'employee',
        type: 'org',
      });

      await expect(
        service.createUser(
          {
            firstName: 'Ana',
            lastName: 'Perez',
            userName: 'anap',
            email: 'ana@x.com',
            password: 'secret12',
            idRole: employeeId,
          },
          'admin',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    test('master si puede restaurar un master inactivo', async () => {
      mockPrisma.user.findMany.mockResolvedValue([
        {
          ...existing,
          idRole: 'role-master',
          role: { slug: 'master' },
        },
      ]);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'role-master',
        slug: 'master',
        type: 'system',
      });
      (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      mockPrisma.user.update.mockResolvedValue(existing);
      mockPrisma.user.findUnique.mockResolvedValue({
        ...existing,
        isActive: true,
        password: 'hashed',
        role: { slug: 'master' },
      });

      mockPrisma.userOrganization.deleteMany.mockResolvedValue({ count: 0 });

      const result = await service.createStaff(
        {
          firstName: 'Ana',
          lastName: 'Perez',
          userName: 'anap',
          email: 'ana@x.com',
          password: 'secret12',
          idRole: 'role-master',
        },
        'master',
      );

      expect(result.message).toBe('ADMIN.STAFF_CREATED');
      expect(mockPrisma.user.update).toHaveBeenCalled();
    });

    test('createUser rechaza roles de plataforma', async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'role-admin',
        slug: 'admin',
        type: 'system',
      });

      await expect(
        service.createUser(
          {
            firstName: 'Ana',
            lastName: 'Perez',
            userName: 'anap',
            email: 'ana@x.com',
            password: 'secret12',
            idRole: 'role-admin',
          },
          'master',
        ),
      ).rejects.toMatchObject({ message: 'ADMIN.USE_STAFF_ENDPOINT' });
    });

    test('assignUserToOrg rechaza personal de plataforma', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({ id: 'org-1' });
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'staff-1',
        kind: 'platform',
        role: { slug: 'admin' },
      });

      await expect(
        service.assignUserToOrg(
          'org-1',
          { userId: 'staff-1', roleId: employeeId },
          'master',
        ),
      ).rejects.toMatchObject({
        message: 'ADMIN.PLATFORM_USER_ORG_FORBIDDEN',
      });
    });
  });

  describe('updateUser() hierarchy and lockout', () => {
    const masterUser = {
      id: 'master-1',
      email: 'master@x.com',
      userName: 'master',
      password: 'hashed',
      firstName: 'M',
      lastName: 'A',
      idRole: 'role-master',
      isActive: true,
      kind: 'platform',
      role: { slug: 'master' },
      organizations: [],
    };
    const adminUser = {
      ...masterUser,
      id: 'admin-1',
      idRole: 'role-admin',
      role: { slug: 'admin' },
    };
    const employeeUser = {
      ...masterUser,
      id: 'emp-1',
      idRole: 'role-employee',
      kind: 'tenant',
      role: { slug: 'employee' },
    };

    beforeEach(() => {
      setRoleLevels({
        master: 100,
        admin: 90,
        support: 70,
        executive: 80,
        manager: 60,
        employee: 40,
      });
    });

    function stubTarget(user: typeof masterUser) {
      mockPrisma.user.findUnique.mockImplementation(
        (args: { where: { id: string }; select?: { isActive?: boolean } }) => {
          if (args.select?.isActive) {
            return Promise.resolve({ isActive: user.isActive });
          }
          return Promise.resolve(user);
        },
      );
    }

    test('admin no puede desactivar un master', async () => {
      stubTarget(masterUser);

      await expect(
        service.updateStaff(
          masterUser.id,
          { isActive: false },
          'admin',
          'admin-1',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    test('admin no puede reactivar un master', async () => {
      stubTarget({ ...masterUser, isActive: false });

      await expect(
        service.updateStaff(
          masterUser.id,
          { isActive: true },
          'admin',
          'admin-1',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    test('admin no puede modificar otro admin', async () => {
      stubTarget(adminUser);

      await expect(
        service.updateStaff(
          adminUser.id,
          { isActive: false },
          'admin',
          'admin-2',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    test('admin si puede desactivar un employee', async () => {
      stubTarget(employeeUser);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'role-employee',
        slug: 'employee',
      });
      mockPrisma.user.update.mockResolvedValue({
        ...employeeUser,
        isActive: false,
      });

      const result = await service.updateUser(
        employeeUser.id,
        { isActive: false },
        'admin',
        'admin-1',
      );

      expect(result.message).toBe('ADMIN.USER_UPDATED');
      expect(mockPrisma.user.update).toHaveBeenCalled();
    });

    test('bloquea que un master se desactive a si mismo', async () => {
      stubTarget(masterUser);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'role-master',
        slug: 'master',
      });

      await expect(
        service.updateStaff(
          masterUser.id,
          { isActive: false },
          'master',
          masterUser.id,
        ),
      ).rejects.toMatchObject({ message: 'ADMIN.SELF_LOCKOUT' });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    test('bloquea que un master se degrade a si mismo', async () => {
      stubTarget(masterUser);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'role-admin',
        slug: 'admin',
        type: 'system',
      });

      await expect(
        service.updateStaff(
          masterUser.id,
          { roleId: 'role-admin' },
          'master',
          masterUser.id,
        ),
      ).rejects.toMatchObject({ message: 'ADMIN.SELF_LOCKOUT' });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    test('bloquea degradar al ultimo master activo', async () => {
      stubTarget(masterUser);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'role-admin',
        slug: 'admin',
        type: 'system',
      });
      mockPrisma.user.count.mockResolvedValue(1);

      await expect(
        service.updateStaff(
          masterUser.id,
          { roleId: 'role-admin' },
          'master',
          'other-master',
        ),
      ).rejects.toMatchObject({ message: 'ADMIN.LAST_MASTER' });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    test('bloquea desactivar al ultimo master activo', async () => {
      stubTarget(masterUser);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'role-master',
        slug: 'master',
      });
      mockPrisma.user.count.mockResolvedValue(1);

      await expect(
        service.updateStaff(
          masterUser.id,
          { isActive: false },
          'master',
          'other-master',
        ),
      ).rejects.toMatchObject({ message: 'ADMIN.LAST_MASTER' });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    test('permite degradar un master si queda otro master activo', async () => {
      stubTarget(masterUser);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'role-admin',
        slug: 'admin',
        type: 'system',
      });
      mockPrisma.user.count.mockResolvedValue(2);
      mockPrisma.userOrganization.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.user.update.mockResolvedValue({
        ...masterUser,
        idRole: 'role-admin',
        role: { slug: 'admin' },
      });

      const result = await service.updateStaff(
        masterUser.id,
        { roleId: 'role-admin' },
        'master',
        'other-master',
      );

      expect(result.message).toBe('ADMIN.STAFF_UPDATED');
      expect(mockPrisma.user.update).toHaveBeenCalled();
    });
  });

  describe('deactivateUser()', () => {
    const masterUser = {
      id: 'master-1',
      password: 'hashed',
      idRole: 'role-master',
      isActive: true,
      kind: 'platform',
      role: { slug: 'master' },
      organizations: [],
    };

    beforeEach(() => {
      setRoleLevels({
        master: 100,
        admin: 90,
        executive: 80,
        manager: 60,
        employee: 40,
      });
      mockPrisma.user.findUnique.mockImplementation(
        (args: { select?: { isActive?: boolean } }) => {
          if (args.select?.isActive) {
            return Promise.resolve({ isActive: true });
          }
          return Promise.resolve(masterUser);
        },
      );
    });

    test('bloquea que un master se elimine a si mismo', async () => {
      await expect(
        service.deactivateStaff(masterUser.id, masterUser.id, 'master'),
      ).rejects.toMatchObject({ message: 'ADMIN.SELF_LOCKOUT' });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    test('bloquea eliminar al ultimo master activo', async () => {
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'role-master',
        slug: 'master',
      });
      mockPrisma.user.count.mockResolvedValue(1);

      await expect(
        service.deactivateStaff(masterUser.id, 'other-master', 'master'),
      ).rejects.toMatchObject({ message: 'ADMIN.LAST_MASTER' });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('permanentlyDeleteUser()', () => {
    const mistakenUser = {
      id: 'user-mistake',
      email: 'mistake@x.com',
      userName: 'mistake',
      password: 'hashed',
      firstName: 'Mis',
      lastName: 'Take',
      idRole: 'role-employee',
      isActive: false,
      archivedAt: new Date('2026-01-01T00:00:00.000Z'),
      role: { slug: 'employee' },
      organizations: [],
    };
    const masterUser = {
      id: 'master-1',
      email: 'master@x.com',
      userName: 'master',
      password: 'hashed',
      firstName: 'M',
      lastName: 'A',
      idRole: 'role-master',
      isActive: false,
      archivedAt: new Date('2026-01-01T00:00:00.000Z'),
      role: { slug: 'master' },
      organizations: [],
    };

    function stubNoHistory() {
      mockPrisma.registerSession.count.mockResolvedValue(0);
      mockPrisma.registerSettlement.count.mockResolvedValue(0);
      mockPrisma.pagoMovilTransaction.count.mockResolvedValue(0);
      mockPrisma.subscriptionPayment.count.mockResolvedValue(0);
      mockPrisma.adminApproval.count.mockResolvedValue(0);
    }

    beforeEach(() => {
      setRoleLevels({
        master: 100,
        admin: 90,
        executive: 80,
        manager: 60,
        employee: 40,
      });
      stubNoHistory();
      mockPrisma.$transaction.mockImplementation(
        async (fn: (tx: typeof mockPrisma) => Promise<unknown>) =>
          fn(mockPrisma),
      );
      mockPrisma.refreshToken.deleteMany.mockResolvedValue({ count: 1 });
      mockPrisma.passwordResetToken.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.userOrganization.deleteMany.mockResolvedValue({ count: 1 });
      mockPrisma.invite.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.assistantThread.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.generatedReport.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.supportAccessRequest.deleteMany.mockResolvedValue({
        count: 0,
      });
      mockPrisma.user.delete.mockResolvedValue(mistakenUser);
    });

    test('permite a un master eliminar permanentemente un usuario creado por error', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mistakenUser);

      const result = await service.permanentlyDeleteUser(
        mistakenUser.id,
        'master-1',
        'master',
      );

      expect(result.message).toBe('ADMIN.USER_PERMANENTLY_DELETED');
      expect(mockPrisma.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: mistakenUser.id },
      });
      expect(mockPrisma.userOrganization.deleteMany).toHaveBeenCalledWith({
        where: { userId: mistakenUser.id },
      });
      expect(mockPrisma.invite.deleteMany).toHaveBeenCalledWith({
        where: { invitedById: mistakenUser.id },
      });
      expect(mockPrisma.user.delete).toHaveBeenCalledWith({
        where: { id: mistakenUser.id },
      });
    });

    test('rechaza a un actor que no es master', async () => {
      await expect(
        service.permanentlyDeleteUser(mistakenUser.id, 'admin-1', 'admin'),
      ).rejects.toMatchObject({
        message: 'ADMIN.PERMANENT_DELETE_MASTER_ONLY',
      });
      expect(mockPrisma.user.delete).not.toHaveBeenCalled();
    });

    test('bloquea que un master se elimine a si mismo', async () => {
      await expect(
        service.permanentlyDeleteUser(masterUser.id, masterUser.id, 'master'),
      ).rejects.toMatchObject({ message: 'ADMIN.SELF_PERMANENT_DELETE' });
      expect(mockPrisma.user.delete).not.toHaveBeenCalled();
    });

    test('bloquea eliminar permanentemente al ultimo master activo', async () => {
      mockPrisma.user.findUnique.mockImplementation(
        (args: { select?: { isActive?: boolean } }) => {
          if (args.select?.isActive) {
            return Promise.resolve({ isActive: false });
          }
          return Promise.resolve(masterUser);
        },
      );
      mockPrisma.user.count.mockResolvedValue(0);

      await expect(
        service.permanentlyDeleteUser(masterUser.id, 'other-master', 'master'),
      ).rejects.toMatchObject({ message: 'ADMIN.LAST_MASTER' });
      expect(mockPrisma.user.delete).not.toHaveBeenCalled();
    });

    test('exige que el usuario este archivado antes de eliminarlo', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...mistakenUser,
        archivedAt: null,
        isActive: true,
      });

      await expect(
        service.permanentlyDeleteUser(mistakenUser.id, 'master-1', 'master'),
      ).rejects.toMatchObject({ message: 'ADMIN.USER_NOT_ARCHIVED' });
      expect(mockPrisma.user.delete).not.toHaveBeenCalled();
    });

    test('devuelve 409 si el usuario tiene historial transaccional', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mistakenUser);
      mockPrisma.registerSession.count.mockResolvedValue(1);

      await expect(
        service.permanentlyDeleteUser(mistakenUser.id, 'master-1', 'master'),
      ).rejects.toBeInstanceOf(ConflictException);
      await expect(
        service.permanentlyDeleteUser(mistakenUser.id, 'master-1', 'master'),
      ).rejects.toMatchObject({ message: 'ADMIN.USER_HAS_HISTORY' });
      expect(mockPrisma.user.delete).not.toHaveBeenCalled();
    });
  });

  describe('updateOrg() suspension', () => {
    const org = {
      id: 'org-1',
      name: 'Acme',
      slug: 'acme',
      planId: null,
      isActive: true,
      userMemberships: [],
    };

    test('admin no puede suspender una organizacion', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue(org);

      await expect(
        service.updateOrg(org.id, { isActive: false }, 'admin'),
      ).rejects.toMatchObject({ message: 'ADMIN.ORG_SUSPEND_MASTER_ONLY' });
      expect(mockPrisma.organization.update).not.toHaveBeenCalled();
    });

    test('admin si puede editar detalles que no suspenden', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue(org);
      mockPrisma.organization.update.mockResolvedValue({
        ...org,
        name: 'Acme 2',
      });

      const result = await service.updateOrg(
        org.id,
        { name: 'Acme 2' },
        'admin',
      );

      expect(result.message).toBe('ADMIN.ORG_UPDATED');
      expect(mockPrisma.organization.update).toHaveBeenCalled();
    });

    test('master si puede suspender una organizacion', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue(org);
      mockPrisma.organization.update.mockResolvedValue({
        ...org,
        isActive: false,
      });

      const result = await service.updateOrg(
        org.id,
        { isActive: false },
        'master',
      );

      expect(result.message).toBe('ADMIN.ORG_UPDATED');
      expect(mockPrisma.organization.update).toHaveBeenCalled();
    });
  });

  describe('requestUserPasswordReset()', () => {
    const tenantUser = {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'ana@x.com',
      userName: 'anap',
      password: 'hashed',
      firstName: 'Ana',
      lastName: 'Perez',
      idRole: 'role-employee',
      isActive: true,
      kind: 'tenant',
      role: { slug: 'employee' },
      organizations: [],
    };
    const masterUser = {
      ...tenantUser,
      id: '11111111-1111-4111-8111-111111111111',
      email: 'master@x.com',
      userName: 'master',
      kind: 'platform',
      role: { slug: 'master' },
    };

    beforeEach(() => {
      setRoleLevels({
        master: 100,
        admin: 90,
        support: 70,
        executive: 80,
        manager: 60,
        employee: 40,
      });
    });

    test('envia el enlace de restablecimiento para un usuario tenant', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(tenantUser);
      mockPasswordReset.issueForUser.mockResolvedValue({ emailSent: true });

      const result = await service.requestUserPasswordReset(
        tenantUser.id,
        'admin',
      );

      expect(mockPasswordReset.issueForUser).toHaveBeenCalledWith({
        id: tenantUser.id,
        email: tenantUser.email,
        isActive: true,
      });
      expect(result.message).toBe('ADMIN.PASSWORD_RESET_SENT');
      expect(result.data).toEqual({
        id: tenantUser.id,
        userName: tenantUser.userName,
        email: tenantUser.email,
      });
      expect(result.data).not.toHaveProperty('password');
    });

    test('bloquea que un admin restablezca la contraseña de un master', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(masterUser);

      await expect(
        service.requestUserPasswordReset(masterUser.id, 'admin'),
      ).rejects.toMatchObject({ message: 'USER.ROLE_HIERARCHY' });
      expect(mockPasswordReset.issueForUser).not.toHaveBeenCalled();
    });

    test('permite que un master restablezca la contraseña de un usuario tenant', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(tenantUser);
      mockPasswordReset.issueForUser.mockResolvedValue({ emailSent: true });

      const result = await service.requestUserPasswordReset(
        tenantUser.id,
        'master',
      );

      expect(result.message).toBe('ADMIN.PASSWORD_RESET_SENT');
      expect(mockPasswordReset.issueForUser).toHaveBeenCalled();
    });

    test('falla si el correo de restablecimiento no se pudo enviar', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(tenantUser);
      mockPasswordReset.issueForUser.mockResolvedValue({ emailSent: false });

      await expect(
        service.requestUserPasswordReset(tenantUser.id, 'admin'),
      ).rejects.toMatchObject({
        message: 'ADMIN.PASSWORD_RESET_EMAIL_FAILED',
      });
    });
  });
});
