import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { UsersService } from '../users.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { UserRepository } from '../repository/user.repository';
import { UserFactory } from '../user.factory';
import { setRoleLevels } from '../../../common/auth/role-hierarchy';

describe('UsersService hierarchy', () => {
  let service: UsersService;

  const mockOrgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const employeeRoleId = '00000000-0000-0000-0000-000000000040';
  const managerRoleId = '00000000-0000-0000-0000-000000000060';
  const executiveRoleId = '00000000-0000-0000-0000-000000000080';

  let orgRole = 'executive';
  let systemRole: string | undefined;
  let isSuperAdmin = false;
  const mockContext = {
    getCurrent: () => ({
      organizationId: mockOrgId,
      orgRole,
      systemRole,
      isSuperAdmin,
    }),
  };

  const mockPrisma = {
    role: { findUnique: jest.fn(), findFirst: jest.fn() },
    organization: { findUnique: jest.fn() },
    user: { update: jest.fn() },
    userOrganization: {
      count: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const mockUserRepository = {
    findByUserName: jest.fn(),
    findByEmail: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  };

  const mockUserFactory = {
    createFromDto: jest.fn(),
  };

  beforeEach(async () => {
    orgRole = 'executive';
    systemRole = undefined;
    isSuperAdmin = false;
    setRoleLevels({
      master: 100,
      admin: 90,
      support: 70,
      executive: 80,
      manager: 60,
      employee: 40,
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ContextService, useValue: mockContext },
        { provide: UserRepository, useValue: mockUserRepository },
        { provide: UserFactory, useValue: mockUserFactory },
      ],
    }).compile();

    service = module.get(UsersService);
    jest.clearAllMocks();
    mockPrisma.role.findFirst.mockResolvedValue({
      id: employeeRoleId,
      slug: 'employee',
      name: 'Empleado',
      type: 'org',
    });
  });

  const dto = {
    firstName: 'Ana',
    lastName: 'Perez',
    userName: 'aperez',
    password: 'secret1',
    email: 'ana@example.com',
    idRole: employeeRoleId,
  };

  it('executive can create employee', async () => {
    mockPrisma.role.findUnique.mockResolvedValue({
      id: employeeRoleId,
      slug: 'employee',
      name: 'Empleado',
      type: 'org',
    });
    mockPrisma.role.findFirst.mockResolvedValue({
      id: employeeRoleId,
      slug: 'employee',
      name: 'Empleado',
      type: 'org',
    });
    mockUserRepository.findByUserName.mockResolvedValue(null);
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockPrisma.organization.findUnique.mockResolvedValue({ plan: null });
    mockUserFactory.createFromDto.mockResolvedValue({ ...dto });
    mockUserRepository.create.mockResolvedValue({
      id: 'u1',
      ...dto,
      password: 'hash',
      isActive: true,
      mustChangePassword: false,
      lastLogin: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockPrisma.userOrganization.create.mockResolvedValue({});

    const result = await service.create(dto);
    expect(result.message).toBe('USER.CREATED');
    expect(mockUserRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ idRole: employeeRoleId, kind: 'tenant' }),
    );
    expect(mockPrisma.userOrganization.create).toHaveBeenCalledWith({
      data: {
        userId: 'u1',
        organizationId: mockOrgId,
        roleId: employeeRoleId,
      },
    });
  });

  it('never copies an org role onto User.idRole', async () => {
    mockPrisma.role.findUnique.mockResolvedValue({
      id: managerRoleId,
      slug: 'manager',
      name: 'Gerente',
      type: 'org',
    });
    mockUserRepository.findByUserName.mockResolvedValue(null);
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockPrisma.organization.findUnique.mockResolvedValue({ plan: null });
    mockUserFactory.createFromDto.mockResolvedValue({
      ...dto,
      idRole: managerRoleId,
    });
    mockUserRepository.create.mockResolvedValue({
      id: 'u-mgr',
      ...dto,
      password: 'hash',
      isActive: true,
      mustChangePassword: false,
      lastLogin: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockPrisma.userOrganization.create.mockResolvedValue({});

    await service.create({ ...dto, idRole: managerRoleId });

    expect(mockUserRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ idRole: employeeRoleId, kind: 'tenant' }),
    );
    expect(mockPrisma.userOrganization.create).toHaveBeenCalledWith({
      data: {
        userId: 'u-mgr',
        organizationId: mockOrgId,
        roleId: managerRoleId,
      },
    });
  });

  it('rejects assigning a platform role to a tenant member', async () => {
    mockPrisma.role.findUnique.mockResolvedValue({
      id: 'role-admin',
      slug: 'admin',
      name: 'Admin',
      type: 'system',
    });

    await expect(
      service.create({ ...dto, idRole: 'role-admin' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(mockUserRepository.create).not.toHaveBeenCalled();
  });

  it('executive cannot create executive', async () => {
    mockPrisma.role.findUnique.mockResolvedValue({
      id: executiveRoleId,
      slug: 'executive',
      name: 'Ejecutivo',
    });

    await expect(
      service.create({ ...dto, idRole: executiveRoleId }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('manager can create employee', async () => {
    orgRole = 'manager';
    mockPrisma.role.findUnique.mockResolvedValue({
      id: employeeRoleId,
      slug: 'employee',
      name: 'Empleado',
    });
    mockUserRepository.findByUserName.mockResolvedValue(null);
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockPrisma.organization.findUnique.mockResolvedValue({ plan: null });
    mockUserFactory.createFromDto.mockResolvedValue({ ...dto });
    mockUserRepository.create.mockResolvedValue({
      id: 'u2',
      ...dto,
      password: 'hash',
      isActive: true,
      mustChangePassword: false,
      lastLogin: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockPrisma.userOrganization.create.mockResolvedValue({});

    await expect(service.create(dto)).resolves.toMatchObject({
      message: 'USER.CREATED',
    });
  });

  it('manager cannot create manager', async () => {
    orgRole = 'manager';
    mockPrisma.role.findUnique.mockResolvedValue({
      id: managerRoleId,
      slug: 'manager',
      name: 'Gerente',
    });

    await expect(
      service.create({ ...dto, idRole: managerRoleId }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('employee create is blocked by missing hierarchy (service still checks)', async () => {
    orgRole = 'employee';
    mockPrisma.role.findUnique.mockResolvedValue({
      id: employeeRoleId,
      slug: 'employee',
      name: 'Empleado',
    });

    await expect(service.create(dto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('system master bypasses org membership role for hierarchy', async () => {
    orgRole = 'employee';
    systemRole = 'master';
    isSuperAdmin = true;
    mockPrisma.role.findUnique.mockResolvedValue({
      id: executiveRoleId,
      slug: 'executive',
      name: 'Ejecutivo',
    });
    mockUserRepository.findByUserName.mockResolvedValue(null);
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockPrisma.organization.findUnique.mockResolvedValue({ plan: null });
    mockUserFactory.createFromDto.mockResolvedValue({
      ...dto,
      idRole: executiveRoleId,
    });
    mockUserRepository.create.mockResolvedValue({
      id: '1',
      ...dto,
      idRole: executiveRoleId,
      password: 'hashed',
    });
    mockPrisma.userOrganization.create.mockResolvedValue({});

    await expect(
      service.create({ ...dto, idRole: executiveRoleId }),
    ).resolves.toMatchObject({ message: 'USER.CREATED' });
  });

  it('system admin bypasses org membership role for hierarchy', async () => {
    orgRole = 'employee';
    systemRole = 'admin';
    isSuperAdmin = false;
    mockPrisma.role.findUnique.mockResolvedValue({
      id: executiveRoleId,
      slug: 'executive',
      name: 'Ejecutivo',
    });
    mockUserRepository.findByUserName.mockResolvedValue(null);
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockPrisma.organization.findUnique.mockResolvedValue({ plan: null });
    mockUserFactory.createFromDto.mockResolvedValue({
      ...dto,
      idRole: executiveRoleId,
    });
    mockUserRepository.create.mockResolvedValue({
      id: '2',
      ...dto,
      idRole: executiveRoleId,
      password: 'hashed',
    });
    mockPrisma.userOrganization.create.mockResolvedValue({});

    await expect(
      service.create({ ...dto, idRole: executiveRoleId }),
    ).resolves.toMatchObject({ message: 'USER.CREATED' });
  });

  const existingUser = {
    id: 'existing-1',
    firstName: 'Ana',
    lastName: 'Perez',
    userName: 'aperez',
    email: 'ana@example.com',
    password: 'old-hash',
    idRole: employeeRoleId,
    isActive: true,
    mustChangePassword: false,
    lastLogin: null,
    currentOrganizationId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  function stubTargetRole() {
    mockPrisma.role.findUnique.mockResolvedValue({
      id: employeeRoleId,
      slug: 'employee',
      name: 'Empleado',
      type: 'org',
    });
  }

  it('rejects restoring a platform user into an organization', async () => {
    stubTargetRole();
    const platformUser = {
      ...existingUser,
      kind: 'platform' as const,
      role: { id: 'role-master', name: 'Master', slug: 'master' },
    };
    mockUserRepository.findByUserName.mockResolvedValue(platformUser);
    mockUserRepository.findByEmail.mockResolvedValue(platformUser);

    await expect(service.create(dto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(mockPrisma.userOrganization.create).not.toHaveBeenCalled();
  });

  it('restores an unlinked user instead of creating a duplicate', async () => {
    stubTargetRole();
    mockUserRepository.findByUserName.mockResolvedValue(existingUser);
    mockUserRepository.findByEmail.mockResolvedValue(existingUser);
    mockPrisma.userOrganization.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        user: { ...existingUser, isActive: true },
        roleId: employeeRoleId,
        role: { id: employeeRoleId, name: 'Empleado', slug: 'employee' },
      });
    mockPrisma.organization.findUnique.mockResolvedValue({ plan: null });
    mockPrisma.userOrganization.create.mockResolvedValue({});
    mockPrisma.user.update.mockResolvedValue(existingUser);

    const result = await service.create(dto);

    expect(result.message).toBe('USER.CREATED');
    expect(mockUserRepository.create).not.toHaveBeenCalled();
    expect(mockPrisma.userOrganization.create).toHaveBeenCalledWith({
      data: {
        userId: existingUser.id,
        organizationId: mockOrgId,
        roleId: employeeRoleId,
      },
    });
  });

  it('reactivates an inactive member instead of conflicting', async () => {
    stubTargetRole();
    const inactive = { ...existingUser, isActive: false };
    mockUserRepository.findByUserName.mockResolvedValue(inactive);
    mockUserRepository.findByEmail.mockResolvedValue(inactive);
    mockUserFactory.createFromDto.mockResolvedValue({
      ...dto,
      password: 'new-hash',
    });
    mockPrisma.userOrganization.findUnique
      .mockResolvedValueOnce({
        userId: inactive.id,
        organizationId: mockOrgId,
        roleId: employeeRoleId,
      })
      .mockResolvedValueOnce({
        user: { ...inactive, password: 'new-hash', isActive: true },
        roleId: employeeRoleId,
        role: { id: employeeRoleId, name: 'Empleado', slug: 'employee' },
      });
    mockPrisma.user.update.mockResolvedValue(inactive);
    mockPrisma.userOrganization.update.mockResolvedValue({});

    const result = await service.create(dto);

    expect(result.message).toBe('USER.CREATED');
    expect(mockPrisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: inactive.id },
        data: expect.objectContaining({
          isActive: true,
          password: 'new-hash',
          deletedAt: null,
        }),
      }),
    );
    expect(mockUserRepository.create).not.toHaveBeenCalled();
    expect(mockPrisma.userOrganization.create).not.toHaveBeenCalled();
  });

  it('rejects creating a user who is already an active member', async () => {
    stubTargetRole();
    mockUserRepository.findByUserName.mockResolvedValue(existingUser);
    mockUserRepository.findByEmail.mockResolvedValue(existingUser);
    mockPrisma.userOrganization.findUnique.mockResolvedValue({
      userId: existingUser.id,
      organizationId: mockOrgId,
      roleId: employeeRoleId,
    });

    await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException);
    expect(mockUserRepository.create).not.toHaveBeenCalled();
  });

  it('rejects when username and email belong to different users', async () => {
    stubTargetRole();
    mockUserRepository.findByUserName.mockResolvedValue(existingUser);
    mockUserRepository.findByEmail.mockResolvedValue({
      ...existingUser,
      id: 'other-user',
      userName: 'other',
    });

    await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException);
    expect(mockUserRepository.create).not.toHaveBeenCalled();
  });

  describe('update()', () => {
    const masterSystemRoleId = '00000000-0000-0000-0000-000000000100';

    function stubMembership(orgRoleSlug: string, orgRoleId: string) {
      mockPrisma.userOrganization.findUnique
        .mockResolvedValueOnce({
          role: { slug: orgRoleSlug },
          roleId: orgRoleId,
        })
        .mockResolvedValueOnce({
          user: {
            ...existingUser,
            idRole: masterSystemRoleId,
            role: { id: masterSystemRoleId, name: 'Master', slug: 'master' },
          },
          roleId: orgRoleId,
          role: { id: orgRoleId, name: orgRoleSlug, slug: orgRoleSlug },
        });
    }

    it('preserves users.id_role and only updates membership role', async () => {
      stubMembership('employee', employeeRoleId);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: managerRoleId,
        slug: 'manager',
        name: 'Gerente',
      });
      mockPrisma.userOrganization.update.mockResolvedValue({});
      mockUserRepository.update.mockResolvedValue(existingUser);

      const result = await service.update(existingUser.id, {
        firstName: 'Anita',
        idRole: managerRoleId,
      });

      expect(result.message).toBe('USER.UPDATED');
      expect(mockPrisma.userOrganization.update).toHaveBeenCalledWith({
        where: {
          userId_organizationId: {
            userId: existingUser.id,
            organizationId: mockOrgId,
          },
        },
        data: { roleId: managerRoleId },
      });
      expect(mockUserRepository.update).toHaveBeenCalledWith(
        existingUser.id,
        expect.not.objectContaining({ idRole: managerRoleId }),
      );
      expect(mockUserRepository.update.mock.calls[0][1].idRole).toBeUndefined();
    });

    it('does not let an executive downgrade a platform master system role', async () => {
      stubMembership('employee', employeeRoleId);
      mockPrisma.role.findUnique.mockResolvedValue({
        id: employeeRoleId,
        slug: 'employee',
        name: 'Empleado',
      });
      mockPrisma.userOrganization.update.mockResolvedValue({});
      mockUserRepository.update.mockResolvedValue(existingUser);

      await service.update(existingUser.id, {
        firstName: 'Master',
        idRole: employeeRoleId,
      });

      expect(mockUserRepository.update.mock.calls[0][1].idRole).toBeUndefined();
    });
  });
});
