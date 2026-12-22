import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from '../users.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { UserRepository } from '../repository/user.repository';
import { UserFactory } from '../user.factory';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { CompaniesService } from '../../companies/companies.service';
import { setRoleLevels } from '../../../common/auth/role-hierarchy';

describe('UsersService per-organization deactivation', () => {
  let service: UsersService;
  const orgA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const userId = 'user-1';

  const mockPrisma = {
    role: { findUnique: jest.fn(), findFirst: jest.fn() },
    organization: { findUnique: jest.fn() },
    user: { update: jest.fn(), create: jest.fn() },
    userOrganization: {
      count: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    invite: { count: jest.fn() },
    company: { findMany: jest.fn().mockResolvedValue([]) },
    userCompany: {
      upsert: jest.fn(),
      deleteMany: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest.fn(),
    $executeRaw: jest.fn(),
  };

  const mockUserRepository = {
    findByUserName: jest.fn(),
    findByEmail: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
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
        {
          provide: ContextService,
          useValue: {
            getCurrent: () => ({
              organizationId: orgA,
              orgRole: 'executive',
              userId: 'actor-1',
            }),
          },
        },
        { provide: UserRepository, useValue: mockUserRepository },
        { provide: UserFactory, useValue: { createFromDto: jest.fn() } },
        {
          provide: AuditLogService,
          useValue: { log: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: CompaniesService,
          useValue: {
            listUserCompanies: jest.fn(),
            setUserCompanies: jest.fn(),
          },
        },
      ],
    }).compile();
    service = module.get(UsersService);
    jest.clearAllMocks();
    mockPrisma.userOrganization.findUnique
      .mockResolvedValueOnce({
        isActive: true,
        role: { slug: 'employee' },
        roleId: 'role-emp',
        user: { isActive: true },
      })
      .mockResolvedValueOnce({
        isActive: false,
        user: {
          id: userId,
          firstName: 'Ana',
          lastName: 'Perez',
          userName: 'aperez',
          email: 'ana@example.com',
          password: 'hash',
          isActive: true,
          currentOrganizationId: orgA,
        },
        roleId: 'role-emp',
        role: { id: 'role-emp', name: 'Empleado', slug: 'employee' },
      });
    mockPrisma.userOrganization.update.mockResolvedValue({});
    mockUserRepository.update.mockResolvedValue({});
  });

  it('deactivates membership in org A without touching global User.isActive', async () => {
    await service.update(userId, { isActive: false }, 'actor-1');

    expect(mockPrisma.userOrganization.update).toHaveBeenCalledWith({
      where: {
        userId_organizationId: { userId, organizationId: orgA },
      },
      data: { isActive: false },
    });
    expect(mockUserRepository.update).toHaveBeenCalledWith(
      userId,
      expect.not.objectContaining({ isActive: false }),
    );
    expect(mockPrisma.user.update).not.toHaveBeenCalled();
  });
});
