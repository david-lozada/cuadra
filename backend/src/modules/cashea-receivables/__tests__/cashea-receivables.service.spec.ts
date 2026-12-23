import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus } from '@nestjs/common';
import { CasheaReceivablesService } from '../cashea-receivables.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { AuditLogService } from '../../audit-log/audit-log.service';

describe('CasheaReceivablesService', () => {
  let service: CasheaReceivablesService;
  const orgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const receivableId = '00000000-0000-0000-0000-000000000077';

  const pendingRow = {
    id: receivableId,
    saleId: '00000000-0000-0000-0000-000000000001',
    cashRegisterSessionId: null,
    orderCode: 'CSH-1001',
    financedAmount: 46.4,
    currency: 'VES',
    casheaLevel: 1,
    downPaymentPercent: 60,
    casheaLine: 'principal',
    commissionPercent: null,
    expectedNet: null,
    status: 'pending',
    settledAt: null,
    settledNetAmount: null,
    commissionAmount: null,
    notes: null,
    createdAt: new Date('2026-12-23T00:00:00.000Z'),
    updatedAt: new Date('2026-12-23T00:00:00.000Z'),
    sale: { id: '00000000-0000-0000-0000-000000000001', code: '00001' },
  };

  const mockPrisma = {
    casheaReceivable: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };
  const mockAuditLog = { log: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CasheaReceivablesService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: ContextService,
          useValue: { getCurrent: () => ({ organizationId: orgId }) },
        },
        { provide: AuditLogService, useValue: mockAuditLog },
      ],
    }).compile();
    service = module.get(CasheaReceivablesService);
    jest.clearAllMocks();
  });

  it('lists pending Cashea orders for the organization', async () => {
    mockPrisma.casheaReceivable.count.mockResolvedValue(1);
    mockPrisma.casheaReceivable.findMany.mockResolvedValue([pendingRow]);

    const result = await service.findAll({
      status: 'pending',
      page: 1,
      limit: 20,
    });
    expect(result.total).toBe(1);
    expect(result.data[0]).toEqual(
      expect.objectContaining({
        orderCode: 'CSH-1001',
        financedAmount: 46.4,
        status: 'pending',
      }),
    );
    expect(mockPrisma.casheaReceivable.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: orgId,
          status: 'pending',
        }),
      }),
    );
  });

  it('settles a pending receivable with net amount and commission', async () => {
    mockPrisma.casheaReceivable.findFirst.mockResolvedValue(pendingRow);
    mockPrisma.casheaReceivable.update.mockResolvedValue({
      ...pendingRow,
      status: 'settled',
      settledAt: new Date('2026-12-23T12:00:00.000Z'),
      settledNetAmount: 44,
      commissionAmount: 2.4,
      notes: 'Portal de Aliados',
    });

    const result = await service.settle(receivableId, {
      settledNetAmount: 44,
      commissionAmount: 2.4,
      notes: 'Portal de Aliados',
    });

    expect(result.data.status).toBe('settled');
    expect(result.data.settledNetAmount).toBe(44);
    expect(result.data.commissionAmount).toBe(2.4);
    expect(mockPrisma.casheaReceivable.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: receivableId },
        data: expect.objectContaining({
          status: 'settled',
          settledNetAmount: 44,
          commissionAmount: 2.4,
        }),
      }),
    );
  });

  it('rejects settling a receivable that is not pending', async () => {
    mockPrisma.casheaReceivable.findFirst.mockResolvedValue({
      ...pendingRow,
      status: 'settled',
    });

    await expect(
      service.settle(receivableId, { settledNetAmount: 44 }),
    ).rejects.toMatchObject({
      errorCode: 'CASHEA_002',
      status: HttpStatus.CONFLICT,
    });
  });
});
