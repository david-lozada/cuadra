import { Test, TestingModule } from '@nestjs/testing';
import { SalesService } from '../sales.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { DashboardService } from '../../dashboard/dashboard.service';
import { StocksService } from '../../stocks/stocks.service';
import { CashRegisterService } from '../../cash-register/cash-register.service';
import { StocksService as InventoryService } from '../../stocks/stocks.service';

describe('manager active company scoping', () => {
  const orgId = 'org-1';
  let companyId = 'co-a';

  const salesPrisma = {
    sale: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const cashPrisma = {
    cashRegister: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    registerSession: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    organization: {
      findUnique: jest.fn().mockResolvedValue({
        plan: { maxCashRegisters: null },
      }),
    },
    $transaction: jest.fn(),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockResolvedValue([{ count: 0 }]),
  };

  const stockPrisma = {
    stock: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    product: { findMany: jest.fn().mockResolvedValue([]) },
  };

  const context = {
    getCurrent: () => ({
      organizationId: orgId,
      companyId,
      orgRole: 'manager',
      userId: 'mgr-1',
    }),
  };

  let sales: SalesService;
  let cash: CashRegisterService;
  let stocks: InventoryService;

  beforeEach(async () => {
    companyId = 'co-a';
    const salesModule: TestingModule = await Test.createTestingModule({
      providers: [
        SalesService,
        { provide: PrismaService, useValue: salesPrisma },
        { provide: ContextService, useValue: context },
        { provide: AuditLogService, useValue: { log: jest.fn() } },
        {
          provide: DashboardService,
          useValue: { notifySaleCreated: jest.fn() },
        },
        { provide: StocksService, useValue: { issue: jest.fn() } },
      ],
    }).compile();
    sales = salesModule.get(SalesService);

    const cashModule: TestingModule = await Test.createTestingModule({
      providers: [
        CashRegisterService,
        { provide: PrismaService, useValue: cashPrisma },
        { provide: ContextService, useValue: context },
      ],
    }).compile();
    cash = cashModule.get(CashRegisterService);

    const stockModule: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: PrismaService, useValue: stockPrisma },
        { provide: ContextService, useValue: context },
      ],
    }).compile();
    stocks = stockModule.get(InventoryService);
    jest.clearAllMocks();
    salesPrisma.sale.findMany.mockResolvedValue([]);
    salesPrisma.sale.count.mockResolvedValue(0);
    cashPrisma.cashRegister.findMany.mockResolvedValue([]);
    cashPrisma.registerSession.findMany.mockResolvedValue([]);
    cashPrisma.organization.findUnique.mockResolvedValue({
      plan: { maxCashRegisters: null },
    });
    cashPrisma.$transaction.mockImplementation(
      async (fn: (tx: typeof cashPrisma) => Promise<unknown>) => fn(cashPrisma),
    );
    cashPrisma.$executeRaw.mockResolvedValue(1);
    cashPrisma.$queryRaw.mockResolvedValue([{ count: 0 }]);
    stockPrisma.stock.findMany.mockResolvedValue([]);
    stockPrisma.stock.count.mockResolvedValue(0);
  });

  it('reads company A sales, registers, sessions, and stock', async () => {
    await sales.findAll();
    await cash.findAll();
    await cash.findSessions('abierta');
    await stocks.findAll();

    expect(salesPrisma.sale.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: orgId,
          companyId: 'co-a',
        }),
      }),
    );
    expect(cashPrisma.cashRegister.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: orgId,
          companyId: 'co-a',
        }),
      }),
    );
    expect(cashPrisma.registerSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: orgId,
          companyId: 'co-a',
          status: 'abierta',
        }),
      }),
    );
    expect(stockPrisma.stock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ available: true, companyId: 'co-a' }),
      }),
    );
  });

  it('switches reads to company B without leaking company A', async () => {
    companyId = 'co-b';
    await sales.findAll();
    await cash.findAll();
    await stocks.findAll();

    expect(salesPrisma.sale.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ companyId: 'co-b' }),
      }),
    );
    expect(cashPrisma.cashRegister.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ companyId: 'co-b' }),
      }),
    );
    expect(stockPrisma.stock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ companyId: 'co-b' }),
      }),
    );
  });

  it('attaches new cash registers to the active company', async () => {
    cashPrisma.cashRegister.create.mockResolvedValue({ id: 'caja-1' });
    await cash.create({ name: 'Caja 1', code: 'C1' } as never);
    expect(cashPrisma.cashRegister.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: orgId,
        companyId: 'co-a',
      }),
    });
  });
});
