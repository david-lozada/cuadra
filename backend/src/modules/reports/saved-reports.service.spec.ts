import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../tenant/context.service';

describe('ReportsService saved reports', () => {
  let service: ReportsService;
  const orgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const otherOrg = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const userId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const savedId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

  const mockContext = {
    getCurrent: () => ({ organizationId: orgId }),
  };

  const mockPrisma = {
    savedReport: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    generatedReport: {},
    $queryRaw: jest.fn(),
  };

  const validConfig = {
    source: 'sales',
    groupBy: 'category',
    metrics: ['revenue', 'units'],
    visualization: 'combined',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ContextService, useValue: mockContext },
      ],
    }).compile();
    service = module.get(ReportsService);
    jest.clearAllMocks();
  });

  it('lists saved reports scoped to the current organization', async () => {
    mockPrisma.savedReport.count.mockResolvedValue(1);
    mockPrisma.savedReport.findMany.mockResolvedValue([
      { id: savedId, organizationId: orgId, name: 'Ventas por categoría' },
    ]);

    const result = await service.listSaved({ page: 1, limit: 20 });

    expect(mockPrisma.savedReport.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: orgId },
      }),
    );
    expect(result.data).toHaveLength(1);
    expect(result.meta.total).toBe(1);
  });

  it('creates a saved report for the current organization and user', async () => {
    mockPrisma.savedReport.create.mockResolvedValue({
      id: savedId,
      organizationId: orgId,
      userId,
      name: 'Ventas por categoría',
      config: validConfig,
    });

    const created = await service.createSaved(
      { name: '  Ventas por categoría  ', config: validConfig },
      userId,
    );

    expect(mockPrisma.savedReport.create).toHaveBeenCalledWith({
      data: {
        organizationId: orgId,
        userId,
        name: 'Ventas por categoría',
        config: validConfig,
      },
    });
    expect(created.id).toBe(savedId);
  });

  it('rejects saved configs with unknown sources', async () => {
    await expect(
      service.createSaved(
        {
          name: 'Hack',
          config: { source: 'users', groupBy: 'day', metrics: ['count'] },
        },
        userId,
      ),
    ).rejects.toBeTruthy();
    expect(mockPrisma.savedReport.create).not.toHaveBeenCalled();
  });

  it('does not return a saved report from another organization', async () => {
    mockPrisma.savedReport.findFirst.mockResolvedValue(null);
    await expect(service.getSaved(savedId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(mockPrisma.savedReport.findFirst).toHaveBeenCalledWith({
      where: { id: savedId, organizationId: orgId },
    });
    expect(otherOrg).not.toBe(orgId);
  });

  it('updates a saved report that belongs to the organization', async () => {
    mockPrisma.savedReport.findFirst.mockResolvedValue({
      id: savedId,
      organizationId: orgId,
    });
    mockPrisma.savedReport.update.mockResolvedValue({
      id: savedId,
      name: 'Top productos',
    });

    const updated = await service.updateSaved(savedId, {
      name: 'Top productos',
    });
    expect(mockPrisma.savedReport.update).toHaveBeenCalledWith({
      where: { id: savedId },
      data: { name: 'Top productos' },
    });
    expect(updated.name).toBe('Top productos');
  });

  it('deletes a saved report that belongs to the organization', async () => {
    mockPrisma.savedReport.findFirst.mockResolvedValue({
      id: savedId,
      organizationId: orgId,
    });
    mockPrisma.savedReport.delete.mockResolvedValue({ id: savedId });

    await expect(service.removeSaved(savedId)).resolves.toEqual({
      message: 'Saved report deleted',
    });
    expect(mockPrisma.savedReport.delete).toHaveBeenCalledWith({
      where: { id: savedId },
    });
  });
});
