import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  CashRegisterService,
  casheaSummaryFromSession,
  expectedCashFromSession,
} from '../cash-register.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';

describe('cash register expected cash', () => {
  it('keeps USD cash in expectedCashUsd and does not convert it into Bs', () => {
    const result = expectedCashFromSession({
      initialCash: 1000,
      initialCashUsd: 0,
      sales: [
        {
          status: 'ISSUED',
          exchangeRate: 50,
          payments: [{ method: 1, amount: 10, currency: 'USD' }],
        },
      ],
    });
    expect(result.expectedCash).toBe(1000);
    expect(result.expectedCashUsd).toBe(10);
  });

  it('M2: excludes ANNULLED and DRAFT and includes initialCashUsd', () => {
    const result = expectedCashFromSession({
      initialCash: 1000,
      initialCashUsd: 20,
      sales: [
        {
          status: 'DRAFT',
          exchangeRate: 50,
          payments: [{ method: 1, amount: 200, currency: 'VED' }],
        },
        {
          status: 'ANNULLED',
          exchangeRate: 50,
          payments: [{ method: 1, amount: 300, currency: 'VED' }],
        },
        {
          status: 'ISSUED',
          exchangeRate: 50,
          payments: [{ method: 1, amount: 5, currency: 'USD' }],
        },
      ],
    });
    expect(result.expectedCash).toBe(1000);
    expect(result.expectedCashUsd).toBe(25);
  });

  it('keeps mixed Bs and USD cash sales in their physical drawers', () => {
    const result = expectedCashFromSession({
      initialCash: 200,
      initialCashUsd: 15,
      sales: [
        {
          status: 'ISSUED',
          exchangeRate: 50,
          payments: [
            { method: 1, amount: 80, currency: 'VES' },
            { method: 1, amount: 12, currency: 'USD' },
            { method: 2, amount: 40, currency: 'VES' },
            { method: 3, amount: 9, currency: 'USD' },
          ],
        },
      ],
    });
    expect(result.expectedCash).toBe(280);
    expect(result.expectedCashUsd).toBe(27);
  });

  it('incluye ventas POS ISSUED en el efectivo esperado', () => {
    const result = expectedCashFromSession({
      initialCash: 100,
      initialCashUsd: 0,
      sales: [
        {
          status: 'ISSUED',
          exchangeRate: 50,
          payments: [{ method: 1, amount: 250, currency: 'VED' }],
        },
      ],
    });
    expect(result.expectedCash).toBe(350);
  });

  it('never adds Cashea financed amounts to physical cash', () => {
    const result = expectedCashFromSession({
      initialCash: 100,
      initialCashUsd: 0,
      sales: [
        {
          status: 'ISSUED',
          exchangeRate: 50,
          payments: [
            { method: 1, amount: 60, currency: 'VES' },
            { method: 7, amount: 40, currency: 'VES' },
          ],
        },
      ],
    });
    expect(result.expectedCash).toBe(160);
  });
});

describe('casheaSummaryFromSession', () => {
  it('lists Cashea order codes and financed totals for the shift', () => {
    const summary = casheaSummaryFromSession({
      sales: [
        {
          status: 'ISSUED',
          payments: [
            { method: 1, amount: 60, currency: 'VES', reference: null },
            {
              method: 7,
              amount: 40,
              currency: 'VES',
              reference: 'CSH-1001',
            },
          ],
        },
        {
          status: 'ANNULLED',
          payments: [
            {
              method: 7,
              amount: 99,
              currency: 'VES',
              reference: 'CSH-VOID',
            },
          ],
        },
      ],
    });
    expect(summary.count).toBe(1);
    expect(summary.totalFinanced).toBe(40);
    expect(summary.orders).toEqual([
      { orderCode: 'CSH-1001', amount: 40, currency: 'VES' },
    ]);
  });
});

describe('CashRegisterService.close', () => {
  let service: CashRegisterService;
  const orgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const sessionId = '00000000-0000-0000-0000-000000000123';
  const mockPrisma = {
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CashRegisterService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: ContextService,
          useValue: { getCurrent: () => ({ organizationId: orgId }) },
        },
      ],
    }).compile();
    service = module.get(CashRegisterService);
    jest.clearAllMocks();
  });

  it('debe cerrar dentro de una transacción con FOR UPDATE y contar ventas ISSUED', async () => {
    const queryRaw = jest.fn().mockResolvedValue([
      {
        id: sessionId,
        organization_id: orgId,
        status: 'abierta',
        user_id: 'user-1',
        initial_cash: 100,
        initial_cash_usd: 0,
      },
    ]);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          $queryRaw: queryRaw,
          registerSession: {
            findFirst: jest.fn().mockResolvedValue({
              id: sessionId,
              userId: 'user-1',
              status: 'abierta',
              initialCash: 100,
              initialCashUsd: 0,
              sales: [
                {
                  status: 'ISSUED',
                  exchangeRate: 50,
                  payments: [
                    { method: 1, amount: 40, currency: 'VED' },
                    {
                      method: 7,
                      amount: 25,
                      currency: 'VES',
                      reference: 'CSH-77',
                    },
                  ],
                },
              ],
            }),
            update: jest.fn().mockResolvedValue({
              id: sessionId,
              status: 'cerrada',
            }),
          },
          registerSettlement: {
            create: jest.fn().mockResolvedValue({
              id: 'set-1',
              expectedCash: 140,
              countedCash: 140,
              difference: 0,
              expectedCashUsd: 0,
              countedCashUsd: 0,
              differenceUsd: 0,
            }),
          },
        };
        return fn(tx);
      },
    );

    const result = await service.close(
      sessionId,
      { countedCash: 140 },
      'user-1',
    );
    const sql = (queryRaw.mock.calls[0][0] as TemplateStringsArray).join(' ');
    expect(sql).toContain('FOR UPDATE');
    expect(result.data.settlement.expectedCash).toBe(140);
    expect(result.data.casheaSummary).toEqual({
      totalFinanced: 25,
      totalFinancedUsd: 0,
      count: 1,
      orders: [{ orderCode: 'CSH-77', amount: 25, currency: 'VES' }],
    });
  });

  it('persists Bs and USD arqueo separately and defaults omitted countedCashUsd to 0', async () => {
    const createSettlement = jest
      .fn()
      .mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'set-usd',
          ...data,
        }),
      );
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          $queryRaw: jest.fn().mockResolvedValue([
            {
              id: sessionId,
              organization_id: orgId,
              status: 'abierta',
              user_id: 'user-1',
              initial_cash: 100,
              initial_cash_usd: 20,
            },
          ]),
          registerSession: {
            findFirst: jest.fn().mockResolvedValue({
              id: sessionId,
              userId: 'user-1',
              status: 'abierta',
              initialCash: 100,
              initialCashUsd: 20,
              sales: [
                {
                  status: 'ISSUED',
                  exchangeRate: 50,
                  payments: [
                    { method: 1, amount: 40, currency: 'VES' },
                    { method: 1, amount: 10, currency: 'USD' },
                  ],
                },
              ],
            }),
            update: jest.fn().mockResolvedValue({
              id: sessionId,
              status: 'cerrada',
            }),
          },
          registerSettlement: {
            create: createSettlement,
          },
        };
        return fn(tx);
      },
    );

    const mixed = await service.close(
      sessionId,
      { countedCash: 150, countedCashUsd: 28 },
      'user-1',
    );
    expect(createSettlement).toHaveBeenCalledWith({
      data: expect.objectContaining({
        expectedCash: 140,
        countedCash: 150,
        difference: 10,
        expectedCashUsd: 30,
        countedCashUsd: 28,
        differenceUsd: -2,
      }),
    });
    expect(mixed.data.settlement.expectedCash).toBe(140);
    expect(mixed.data.settlement.countedCashUsd).toBe(28);
    expect(mixed.data.settlement.differenceUsd).toBe(-2);

    createSettlement.mockClear();
    const omittedUsd = await service.close(
      sessionId,
      { countedCash: 140 },
      'user-1',
    );
    expect(createSettlement).toHaveBeenCalledWith({
      data: expect.objectContaining({
        expectedCashUsd: 30,
        countedCashUsd: 0,
        differenceUsd: -30,
      }),
    });
    expect(omittedUsd.data.settlement.countedCashUsd).toBe(0);
  });

  it('records surplus and shortage independently for Bs and USD', async () => {
    const createSettlement = jest
      .fn()
      .mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'set-diff',
          ...data,
        }),
      );
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          $queryRaw: jest.fn().mockResolvedValue([
            {
              id: sessionId,
              organization_id: orgId,
              status: 'abierta',
              user_id: 'user-1',
              initial_cash: 50,
              initial_cash_usd: 5,
            },
          ]),
          registerSession: {
            findFirst: jest.fn().mockResolvedValue({
              id: sessionId,
              userId: 'user-1',
              status: 'abierta',
              initialCash: 50,
              initialCashUsd: 5,
              sales: [],
            }),
            update: jest.fn().mockResolvedValue({
              id: sessionId,
              status: 'cerrada',
            }),
          },
          registerSettlement: { create: createSettlement },
        };
        return fn(tx);
      },
    );

    const result = await service.close(
      sessionId,
      { countedCash: 40, countedCashUsd: 8 },
      'user-1',
    );
    expect(result.data.settlement.difference).toBe(-10);
    expect(result.data.settlement.differenceUsd).toBe(3);
  });

  it('debe rechazar un segundo cierre de la misma sesión', async () => {
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          $queryRaw: jest.fn().mockResolvedValue([
            {
              id: sessionId,
              organization_id: orgId,
              status: 'cerrada',
            },
          ]),
        };
        return fn(tx);
      },
    );

    await expect(
      service.close(sessionId, { countedCash: 0 }, 'user-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('CashRegisterService plan limits and occupancy', () => {
  let service: CashRegisterService;
  const orgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const registerId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const cashierId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const otherCashierId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const sessionId = '00000000-0000-0000-0000-000000000123';

  const mockPrisma = {
    organization: { findUnique: jest.fn() },
    cashRegister: {
      create: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    registerSession: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };

  let contextValue: {
    organizationId: string;
    userId?: string;
    orgRole?: string;
    companyId?: string;
    isSuperAdmin?: boolean;
  };

  beforeEach(async () => {
    contextValue = {
      organizationId: orgId,
      userId: cashierId,
      orgRole: 'employee',
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CashRegisterService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: ContextService,
          useValue: { getCurrent: () => contextValue },
        },
      ],
    }).compile();
    service = module.get(CashRegisterService);
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma),
    );
    mockPrisma.$executeRaw = jest.fn().mockResolvedValue(1);
    mockPrisma.$queryRaw.mockImplementation(
      async (strings: TemplateStringsArray) => {
        const sql = Array.isArray(strings)
          ? strings.join(' ')
          : String(strings);
        if (sql.includes('COUNT')) {
          const count = await mockPrisma.cashRegister.count();
          return [{ count }];
        }
        return [{ id: orgId }];
      },
    );
  });

  it('rejects creating a cash register when Básico already has 1 active caja', async () => {
    mockPrisma.organization.findUnique.mockResolvedValue({
      plan: { maxCashRegisters: 1 },
    });
    mockPrisma.cashRegister.count.mockResolvedValue(1);

    await expect(
      service.create({ name: 'Caja 2', code: 'C2' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(mockPrisma.cashRegister.create).not.toHaveBeenCalled();
  });

  it('allows a third caja on Negocio and rejects a fourth', async () => {
    mockPrisma.organization.findUnique.mockResolvedValue({
      plan: { maxCashRegisters: 3 },
    });
    mockPrisma.cashRegister.count.mockResolvedValueOnce(2);
    mockPrisma.cashRegister.create.mockResolvedValue({
      id: registerId,
      name: 'Caja 3',
      code: 'C3',
    });

    await expect(
      service.create({ name: 'Caja 3', code: 'C3' }),
    ).resolves.toMatchObject({ data: { code: 'C3' } });

    mockPrisma.cashRegister.count.mockResolvedValueOnce(3);
    await expect(
      service.create({ name: 'Caja 4', code: 'C4' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows unlimited cajas when the plan maxCashRegisters is null', async () => {
    mockPrisma.organization.findUnique.mockResolvedValue({
      plan: { maxCashRegisters: null },
    });
    mockPrisma.cashRegister.count.mockResolvedValue(25);
    mockPrisma.cashRegister.create.mockResolvedValue({
      id: registerId,
      name: 'Caja 26',
      code: 'C26',
    });

    await expect(
      service.create({ name: 'Caja 26', code: 'C26' }),
    ).resolves.toMatchObject({ data: { code: 'C26' } });
  });

  it('rejects reactivating a caja when the plan limit is already reached', async () => {
    mockPrisma.cashRegister.findFirst.mockResolvedValue({
      id: registerId,
      isActive: false,
    });
    mockPrisma.organization.findUnique.mockResolvedValue({
      plan: { maxCashRegisters: 1 },
    });
    mockPrisma.cashRegister.count.mockResolvedValue(1);

    await expect(
      service.update(registerId, { isActive: true }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(mockPrisma.cashRegister.update).not.toHaveBeenCalled();
  });

  it('blocks a second cashier from opening an already occupied register', async () => {
    mockPrisma.cashRegister.findFirst.mockResolvedValue({
      id: registerId,
      isActive: true,
      companyId: null,
    });
    mockPrisma.registerSession.findFirst.mockImplementation(
      async ({ where }: { where: Record<string, unknown> }) => {
        if (where.userId === cashierId) return null;
        if (where.cashRegisterId === registerId && where.status === 'abierta') {
          return { id: sessionId, userId: otherCashierId, status: 'abierta' };
        }
        return null;
      },
    );

    await expect(
      service.open(registerId, { initialCash: 0 }, cashierId),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mockPrisma.registerSession.create).not.toHaveBeenCalled();
  });

  it('lets a cashier close their own session and blocks another cashier', async () => {
    const queryRaw = jest.fn().mockResolvedValue([
      {
        id: sessionId,
        organization_id: orgId,
        status: 'abierta',
        user_id: otherCashierId,
        initial_cash: 0,
        initial_cash_usd: 0,
      },
    ]);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          $queryRaw: queryRaw,
          registerSession: {
            findFirst: jest.fn().mockResolvedValue({
              id: sessionId,
              userId: otherCashierId,
              status: 'abierta',
              initialCash: 0,
              initialCashUsd: 0,
              sales: [],
            }),
            update: jest.fn().mockResolvedValue({
              id: sessionId,
              status: 'cerrada',
            }),
          },
          registerSettlement: {
            create: jest.fn().mockResolvedValue({
              id: 'set-1',
              expectedCash: 0,
              countedCash: 0,
              difference: 0,
            }),
          },
        };
        return fn(tx);
      },
    );

    await expect(
      service.close(sessionId, { countedCash: 0 }, cashierId),
    ).rejects.toBeInstanceOf(ForbiddenException);

    contextValue.orgRole = 'manager';
    await expect(
      service.close(sessionId, { countedCash: 0 }, cashierId),
    ).resolves.toMatchObject({ data: { session: { status: 'cerrada' } } });
  });
});
