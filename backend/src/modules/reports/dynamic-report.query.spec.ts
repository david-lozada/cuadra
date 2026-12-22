import { Test, TestingModule } from '@nestjs/testing';
import { ReportsService } from './reports.service';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../tenant/context.service';

describe('ReportsService dynamic query', () => {
  let service: ReportsService;
  const orgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';

  const mockPrisma = {
    $queryRaw: jest.fn(),
    savedReport: {},
    generatedReport: {},
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: ContextService,
          useValue: { getCurrent: () => ({ organizationId: orgId }) },
        },
      ],
    }).compile();
    service = module.get(ReportsService);
    jest.clearAllMocks();
  });

  it('runs the dynamic query with the tenant organization and returns KPIs', async () => {
    mockPrisma.$queryRaw.mockResolvedValue([
      {
        group_key: 'cat-1',
        group_label: 'Víveres',
        count: 10,
        units: 20,
        revenue_usd: 100,
        revenue_ves: 11245,
        cost_usd: 70,
        cost_ves: 7871.5,
        tax_usd: 16,
        tax_ves: 1799.2,
        discounts_usd: 0,
        discounts_ves: 0,
      },
    ]);

    const result = await service.queryDynamic({
      source: 'sales',
      groupBy: 'category',
      metrics: ['revenue', 'units', 'count', 'margin'],
      dateFrom: '2026-12-01',
      dateTo: '2026-12-21',
    });

    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
    const sql = mockPrisma.$queryRaw.mock.calls[0][0] as {
      values: unknown[];
    };
    expect(sql.values).toContain(orgId);
    expect(result.groupCount).toBe(1);
    expect(result.rows[0].label).toBe('Víveres');
    expect(result.kpis).toHaveLength(4);
    expect(result.totals.revenue).toEqual({ usd: 100, ves: 11245 });
  });

  it('runs a second query for the previous period when compare is on', async () => {
    mockPrisma.$queryRaw.mockResolvedValue([]);
    await service.queryDynamic({
      source: 'sales',
      groupBy: 'day',
      metrics: ['revenue'],
      dateFrom: '2026-12-01',
      dateTo: '2026-12-21',
      compare: true,
    });
    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(2);
  });
});
