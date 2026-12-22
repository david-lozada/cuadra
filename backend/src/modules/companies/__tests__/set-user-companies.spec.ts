import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CompaniesService } from '../companies.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';

describe('CompaniesService.setUserCompanies', () => {
  let service: CompaniesService;
  const orgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const companyA = {
    id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    name: 'A',
    taxId: 'J-1',
  };
  const companyB = {
    id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    name: 'B',
    taxId: 'J-2',
  };
  const companyC = {
    id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
    name: 'C',
    taxId: 'J-3',
  };

  let orgRole = 'executive';
  const mockContext = {
    getCurrent: () => ({
      organizationId: orgId,
      userId: 'actor-1',
      orgRole,
    }),
  };

  const mockPrisma = {
    company: { findMany: jest.fn() },
    userCompany: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    userOrganization: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    orgRole = 'executive';
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompaniesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ContextService, useValue: mockContext },
      ],
    }).compile();
    service = module.get(CompaniesService);
    jest.clearAllMocks();
    mockPrisma.userOrganization.findUnique.mockResolvedValue({
      userId: 'user-2',
      organizationId: orgId,
      role: { slug: 'manager' },
    });
    mockPrisma.company.findMany.mockResolvedValue([
      companyA,
      companyB,
      companyC,
    ]);
    mockPrisma.userCompany.findMany.mockResolvedValue([]);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma),
    );
    mockPrisma.userCompany.deleteMany.mockResolvedValue({ count: 0 });
    mockPrisma.userCompany.createMany.mockResolvedValue({ count: 2 });
  });

  it('persists UserCompany rows for multiple companies', async () => {
    mockPrisma.company.findMany
      .mockResolvedValueOnce([companyA, companyB, companyC])
      .mockResolvedValueOnce([{ id: companyA.id }, { id: companyB.id }])
      .mockResolvedValueOnce([companyA, companyB, companyC]);
    mockPrisma.userCompany.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          companyId: companyA.id,
          isDefault: true,
          company: companyA,
        },
        {
          companyId: companyB.id,
          isDefault: false,
          company: companyB,
        },
      ]);

    await service.setUserCompanies('user-2', {
      companyIds: [companyA.id, companyB.id],
    });

    expect(mockPrisma.userCompany.createMany).toHaveBeenCalledWith({
      data: [
        { userId: 'user-2', companyId: companyA.id, isDefault: true },
        { userId: 'user-2', companyId: companyB.id, isDefault: false },
      ],
    });
  });

  it('rejects a company from another organization', async () => {
    mockPrisma.company.findMany
      .mockResolvedValueOnce([companyA, companyB])
      .mockResolvedValueOnce([]);
    await expect(
      service.setUserCompanies('user-2', { companyIds: [companyC.id] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a manager assigning a company they cannot access', async () => {
    orgRole = 'manager';
    mockPrisma.company.findMany.mockResolvedValue([
      companyA,
      companyB,
      companyC,
    ]);
    mockPrisma.userCompany.findMany.mockResolvedValue([
      { companyId: companyA.id, isDefault: true },
      { companyId: companyB.id, isDefault: false },
    ]);

    await expect(
      service.setUserCompanies('user-2', { companyIds: [companyC.id] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires at least one company assignment', async () => {
    await expect(
      service.setUserCompanies('user-2', { companyIds: [] }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
