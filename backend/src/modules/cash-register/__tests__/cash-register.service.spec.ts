import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import {
  CashRegisterService,
  expectedCashFromSession,
} from '../cash-register.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';

describe('cash register expected cash', () => {
  it('C2: $10 cash at rate 50 adds 500 Bs, not 10', () => {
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
    expect(result.expectedCash).toBe(1500);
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
    expect(result.expectedCash).toBe(1250);
    expect(result.expectedCashUsd).toBe(25);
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
              status: 'abierta',
              initialCash: 100,
              initialCashUsd: 0,
              sales: [
                {
                  status: 'ISSUED',
                  exchangeRate: 50,
                  payments: [{ method: 1, amount: 40, currency: 'VED' }],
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
