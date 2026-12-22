import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { UsersService } from '../users.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { UserRepository } from '../repository/user.repository';
import { UserFactory } from '../user.factory';
import { setRoleLevels } from '../../../common/auth/role-hierarchy';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { CompaniesService } from '../../companies/companies.service';

describe('UsersService company assignments', () => {
  let service: UsersService;
  const mockOrgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const employeeRoleId = '00000000-0000-0000-0000-000000000040';
  const companyA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const companyB = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const foreignCompany = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

  let orgRole = 'executive';
  const mockContext = {
    getCurrent: () => ({
      organizationId: mockOrgId,
      orgRole,
      userId: 'actor-1',
    }),
  };

  const mockPrisma = {
    role: { findUnique: jest.fn(), findFirst: jest.fn() },
    organization: { findUnique: jest.fn() },
    user: { update: jest.fn(), create: jest.fn() },
    userOrganization: {
      count: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    invite: { count: jest.fn() },
    company: { findMany: jest.fn() },
    userCompany: {
      upsert: jest.fn(),
      deleteMany: jest.fn(),
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
    $executeRaw: jest.fn(),
  };

  const mockCompanies = {
    listUserCompanies: jest.fn(),
    setUserCompanies: jest.fn(),
  };

  beforeEach(async () => {
    orgRole = 'executive';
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
        {
          provide: UserRepository,
          useValue: {
            findByUserName: jest.fn().mockResolvedValue(null),
            findByEmail: jest.fn().mockResolvedValue(null),
            update: jest.fn(),
          },
        },
        {
          provide: UserFactory,
          useValue: {
            createFromDto: jest.fn().mockImplementation(async (dto) => dto),
          },
        },
        {
          provide: AuditLogService,
          useValue: { log: jest.fn().mockResolvedValue(undefined) },
        },
        { provide: CompaniesService, useValue: mockCompanies },
      ],
    }).compile();

    service = module.get(UsersService);
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma),
    );
    mockPrisma.$executeRaw.mockResolvedValue(1);
    mockPrisma.company.findMany.mockResolvedValue([]);
    mockPrisma.userCompany.findMany.mockResolvedValue([]);
    mockPrisma.role.findFirst.mockResolvedValue({
      id: employeeRoleId,
      slug: 'employee',
      name: 'Empleado',
      type: 'org',
    });
    mockPrisma.role.findUnique.mockResolvedValue({
      id: employeeRoleId,
      slug: 'employee',
      name: 'Empleado',
      type: 'org',
    });
    mockPrisma.organization.findUnique.mockResolvedValue({ plan: null });
    mockPrisma.user.create.mockResolvedValue({
      id: 'u1',
      firstName: 'Ana',
      lastName: 'Perez',
      userName: 'aperez',
      email: 'ana@example.com',
      password: 'hash',
      isActive: true,
    });
    mockPrisma.userOrganization.create.mockResolvedValue({});
    mockPrisma.userOrganization.findUnique.mockResolvedValue({
      userId: 'u1',
      organizationId: mockOrgId,
      roleId: employeeRoleId,
      isActive: true,
      user: {
        id: 'u1',
        firstName: 'Ana',
        lastName: 'Perez',
        userName: 'aperez',
        email: 'ana@example.com',
        password: 'hash',
        isActive: true,
        role: { id: employeeRoleId, name: 'Empleado', slug: 'employee' },
      },
      role: { id: employeeRoleId, name: 'Empleado', slug: 'employee' },
    });
    mockCompanies.setUserCompanies.mockResolvedValue({ data: [] });
  });

  const dto = {
    firstName: 'Ana',
    lastName: 'Perez',
    userName: 'aperez',
    password: 'secret1',
    email: 'ana@example.com',
    idRole: employeeRoleId,
    companyIds: [companyA, companyB],
  };

  it('persists multiple companyIds when creating a user', async () => {
    await service.create(dto);
    expect(mockCompanies.setUserCompanies).toHaveBeenCalledWith('u1', {
      companyIds: [companyA, companyB],
    });
  });

  it('syncs companyIds when editing a user', async () => {
    mockPrisma.userOrganization.findUnique.mockResolvedValue({
      userId: 'u1',
      organizationId: mockOrgId,
      roleId: employeeRoleId,
      isActive: true,
      user: { isActive: true },
      role: { id: employeeRoleId, name: 'Empleado', slug: 'employee' },
    });

    await service.update('u1', { companyIds: [companyA, companyB] }, 'actor-1');

    expect(mockCompanies.setUserCompanies).toHaveBeenCalledWith('u1', {
      companyIds: [companyA, companyB],
    });
  });

  it('rejects company assignment the actor cannot access', async () => {
    mockCompanies.setUserCompanies.mockRejectedValue(
      new ForbiddenException('COMPANY.ACCESS_DENIED'),
    );
    await expect(
      service.create({ ...dto, companyIds: [foreignCompany] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
