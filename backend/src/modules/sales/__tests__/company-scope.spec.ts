import { Test, TestingModule } from '@nestjs/testing';
import { SalesService } from '../sales.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { DashboardService } from '../../dashboard/dashboard.service';
import { StocksService } from '../../stocks/stocks.service';

describe('SalesService company scope', () => {
  let service: SalesService;
  const orgId = 'org-1';
  const companyId = 'co-1';

  const mockPrisma = {
    sale: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SalesService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: ContextService,
          useValue: {
            getCurrent: () => ({ organizationId: orgId, companyId }),
          },
        },
        { provide: AuditLogService, useValue: { log: jest.fn() } },
        {
          provide: DashboardService,
          useValue: { notifySaleCreated: jest.fn() },
        },
        { provide: StocksService, useValue: { issue: jest.fn() } },
      ],
    }).compile();
    service = module.get(SalesService);
    jest.clearAllMocks();
    mockPrisma.sale.findMany.mockResolvedValue([]);
    mockPrisma.sale.count.mockResolvedValue(0);
  });

  it('filters sales reads by organization (company filter is applied by Prisma context)', async () => {
    await service.findAll();
    expect(mockPrisma.sale.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: orgId }),
      }),
    );
  });
});
