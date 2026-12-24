import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus } from '@nestjs/common';
import { StocksService } from '../stocks.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';

describe('StocksService.update', () => {
  let service: StocksService;
  const orgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const stockId = '00000000-0000-0000-0000-000000000010';
  const productId = '00000000-0000-0000-0000-000000000099';

  const mockPrisma = {
    $transaction: jest.fn(),
    stock: { findUnique: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StocksService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: ContextService,
          useValue: { getCurrent: () => ({ organizationId: orgId }) },
        },
      ],
    }).compile();
    service = module.get(StocksService);
    jest.clearAllMocks();
  });

  it('debe bloquear el stock, releer la existencia y rechazar un ajuste negativo', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ id: stockId, existence: 2 }]);
    const recordUpdate = jest.fn();
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          $queryRaw: queryRaw,
          stock: {
            findFirst: jest
              .fn()
              .mockResolvedValueOnce({
                id: stockId,
                idProduct: productId,
                organizationId: orgId,
                companyId: null,
                existence: 8,
              })
              .mockResolvedValueOnce({
                id: stockId,
                idProduct: productId,
                organizationId: orgId,
                companyId: null,
                existence: 2,
              }),
            update: recordUpdate,
            findUniqueOrThrow: jest.fn(),
          },
        };
        return fn(tx);
      },
    );

    await expect(
      service.update(stockId, { existence: -1 }),
    ).rejects.toMatchObject({
      errorCode: 'STOCK_001',
      status: HttpStatus.BAD_REQUEST,
    });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('debe calcular el delta con la existencia bloqueada y no usar la lectura previa', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ id: stockId, existence: 2 }]);
    const stockUpdate = jest.fn().mockResolvedValue({});
    const stockDetCreate = jest.fn().mockResolvedValue({});
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          $queryRaw: queryRaw,
          stock: {
            findFirst: jest
              .fn()
              .mockResolvedValueOnce({
                id: stockId,
                idProduct: productId,
                organizationId: orgId,
                companyId: null,
                existence: 8,
              })
              .mockResolvedValueOnce({
                id: stockId,
                idProduct: productId,
                organizationId: orgId,
                companyId: null,
                existence: 2,
              }),
            update: stockUpdate,
            aggregate: jest.fn().mockResolvedValue({ _sum: { existence: 5 } }),
            findUniqueOrThrow: jest.fn().mockResolvedValue({
              id: stockId,
              existence: 5,
            }),
          },
          product: { update: jest.fn().mockResolvedValue({}) },
          stockDet: { create: stockDetCreate },
        };
        return fn(tx);
      },
    );

    await service.update(stockId, { existence: 5 });

    expect(queryRaw).toHaveBeenCalled();
    const sql = (queryRaw.mock.calls[0][0] as TemplateStringsArray).join(' ');
    expect(sql).toContain('FOR UPDATE');
    expect(stockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          existence: { increment: 3 },
        }),
      }),
    );
  });

  it('debe persistir idBatch null y available al editar una entrada', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ id: stockId, existence: 50 }]);
    const stockUpdate = jest.fn().mockResolvedValue({});
    const productUpdate = jest.fn().mockResolvedValue({});
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          $queryRaw: queryRaw,
          stock: {
            findFirst: jest.fn().mockResolvedValue({
              id: stockId,
              idProduct: productId,
              organizationId: orgId,
              companyId: null,
              existence: 50,
              available: true,
            }),
            update: stockUpdate,
            aggregate: jest.fn().mockResolvedValue({ _sum: { existence: 0 } }),
            findUniqueOrThrow: jest.fn().mockResolvedValue({
              id: stockId,
              existence: 50,
              available: false,
              idBatch: null,
            }),
          },
          product: { update: productUpdate },
          stockDet: { create: jest.fn() },
        };
        return fn(tx);
      },
    );

    await service.update(stockId, {
      idBatch: null,
      available: false,
    });

    expect(stockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: stockId },
        data: expect.objectContaining({ idBatch: null }),
      }),
    );
    expect(stockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: stockId },
        data: expect.objectContaining({ available: false }),
      }),
    );
    expect(productUpdate).toHaveBeenCalled();
  });

  it('debe omitir idBatch y no tocar el lote cuando no viene en el DTO', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ id: stockId, existence: 50 }]);
    const stockUpdate = jest.fn().mockResolvedValue({});
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          $queryRaw: queryRaw,
          stock: {
            findFirst: jest.fn().mockResolvedValue({
              id: stockId,
              idProduct: productId,
              organizationId: orgId,
              companyId: null,
              existence: 50,
              available: true,
            }),
            update: stockUpdate,
            aggregate: jest.fn().mockResolvedValue({ _sum: { existence: 50 } }),
            findUniqueOrThrow: jest.fn().mockResolvedValue({
              id: stockId,
              existence: 50,
            }),
          },
          product: { update: jest.fn().mockResolvedValue({}) },
          stockDet: { create: jest.fn() },
        };
        return fn(tx);
      },
    );

    await service.update(stockId, { existence: 50, available: true });

    expect(stockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ available: true }),
      }),
    );
    const data = stockUpdate.mock.calls[0][0].data as Record<string, unknown>;
    expect(data).not.toHaveProperty('idBatch');
  });
});

describe('StocksService batch assignment plan gate', () => {
  const orgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const stockId = '00000000-0000-0000-0000-000000000010';
  const productId = '00000000-0000-0000-0000-000000000099';
  const batchId = '00000000-0000-0000-0000-0000000000bb';

  async function buildService(planName: string, systemRole?: string) {
    const mockPrisma = {
      $transaction: jest.fn(),
      stock: { findUnique: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StocksService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: ContextService,
          useValue: {
            getCurrent: () => ({
              organizationId: orgId,
              plan: { name: planName, features: [] },
              systemRole,
            }),
          },
        },
      ],
    }).compile();
    return {
      service: module.get(StocksService),
      mockPrisma,
    };
  }

  it('rejects assigning a lote on Plan Básico', async () => {
    const { service, mockPrisma } = await buildService('basico');
    await expect(
      service.create({ idProduct: productId, idBatch: batchId, existence: 1 }),
    ).rejects.toMatchObject({ message: 'PLAN.UPGRADE_REQUIRED' });
    await expect(
      service.update(stockId, { idBatch: batchId }),
    ).rejects.toMatchObject({ message: 'PLAN.UPGRADE_REQUIRED' });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('lets Plan Negocio assign a lote', async () => {
    const { service, mockPrisma } = await buildService('negocio');
    mockPrisma.$transaction.mockResolvedValue({ id: stockId });
    await expect(
      service.create({ idProduct: productId, idBatch: batchId, existence: 0 }),
    ).resolves.toEqual({ data: { id: stockId }, message: 'STOCK.CREATED' });
    expect(mockPrisma.$transaction).toHaveBeenCalled();
  });
});

describe('StocksService.adjust', () => {
  let service: StocksService;
  const orgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const companyId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const productId = '00000000-0000-0000-0000-000000000099';
  const stockId = '00000000-0000-0000-0000-000000000010';

  const mockPrisma = {
    $transaction: jest.fn(),
    product: { findFirst: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StocksService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: ContextService,
          useValue: {
            getCurrent: () => ({ organizationId: orgId, companyId }),
          },
        },
      ],
    }).compile();
    service = module.get(StocksService);
    jest.clearAllMocks();
  });

  it('ajusta la existencia de forma atomica y registra el motivo en el kardex', async () => {
    mockPrisma.product.findFirst.mockResolvedValue({ id: productId });
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ id: stockId, existence: 5 }]);
    const stockUpdate = jest.fn().mockResolvedValue({});
    const stockDetCreate = jest.fn().mockResolvedValue({});
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          $queryRaw: queryRaw,
          stock: {
            update: stockUpdate,
            aggregate: jest.fn().mockResolvedValue({ _sum: { existence: 9 } }),
            create: jest.fn(),
            findMany: jest.fn().mockResolvedValue([
              {
                id: stockId,
                existence: 5,
                createdAt: new Date('2024-01-01'),
              },
            ]),
          },
          product: { update: jest.fn().mockResolvedValue({}) },
          stockDet: { create: stockDetCreate },
        };
        return fn(tx);
      },
    );

    const result = await service.adjust({
      productId,
      newQuantity: 9,
      observation: 'Conteo fisico',
    });

    expect(queryRaw).toHaveBeenCalled();
    const sql = (queryRaw.mock.calls[0][0] as TemplateStringsArray).join(' ');
    expect(sql).toContain('FOR UPDATE');
    expect(stockDetCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          observation: 'Conteo fisico',
          quantity: 4,
        }),
      }),
    );
    expect(result.message).toBe('STOCK.ADJUSTED');
  });
});
