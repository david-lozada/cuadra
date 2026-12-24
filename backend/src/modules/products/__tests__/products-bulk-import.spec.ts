import { Test, TestingModule } from '@nestjs/testing';
import { ProductsService } from '../products.service';
import { isValidEan13 } from '../barcode';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { CacheService } from '../../../shared/cache/cache.service';
import { ContextService } from '../../tenant/context.service';
import { createTestProductEntity } from './fixtures/product.fixture';
import { BulkImportProductsDto } from '../dto/bulk-import-products.dto';

describe('ProductsService.bulkImport()', () => {
  let service: ProductsService;

  const mockOrgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const mockCompanyId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  let mockPlanName: string | undefined;
  const mockContext = {
    getCurrent: () => ({
      organizationId: mockOrgId,
      companyId: mockCompanyId,
      plan: mockPlanName ? { name: mockPlanName, features: [] } : undefined,
    }),
  };
  const mockCache = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
    delByPrefix: jest.fn().mockResolvedValue(undefined),
  };

  const mockPrisma = {
    $transaction: jest.fn(),
    product: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    stock: {
      create: jest.fn(),
      update: jest.fn(),
      aggregate: jest.fn(),
    },
    stockDet: {
      create: jest.fn(),
    },
    category: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    brand: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    exchangeRateDay: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ContextService, useValue: mockContext },
        { provide: CacheService, useValue: mockCache },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
    jest.clearAllMocks();
    mockPlanName = 'negocio';
    mockPrisma.product.findFirst.mockResolvedValue(null);
    mockPrisma.category.findFirst.mockResolvedValue(null);
    mockPrisma.brand.findFirst.mockResolvedValue(null);
    mockPrisma.exchangeRateDay.findFirst.mockResolvedValue({
      rateBcvUsd: 40,
    });
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma),
    );
  });

  function dto(
    rows: BulkImportProductsDto['rows'],
    duplicateMode: BulkImportProductsDto['duplicateMode'] = 'skip',
  ): BulkImportProductsDto {
    return { rows, duplicateMode };
  }

  test('crea un producto con initialStock, Stock en la empresa activa y kardex Saldo inicial', async () => {
    const entity = createTestProductEntity({
      name: 'Cafe',
      code: 'CAF-001',
    });
    mockPrisma.product.create.mockResolvedValue(entity);
    mockPrisma.stock.create.mockResolvedValue({
      id: '00000000-0000-0000-0000-0000000000aa',
      existence: 0,
    });
    mockPrisma.stock.update.mockResolvedValue({
      id: '00000000-0000-0000-0000-0000000000aa',
      existence: 12,
    });
    mockPrisma.stock.aggregate.mockResolvedValue({ _sum: { existence: 12 } });
    mockPrisma.product.update.mockResolvedValue({
      ...entity,
      totalExistence: 12,
    });
    mockPrisma.stockDet.create.mockResolvedValue({});
    mockPrisma.product.findUniqueOrThrow.mockResolvedValue({
      ...entity,
      totalExistence: 12,
    });

    const result = await service.bulkImport(
      dto([
        {
          code: 'CAF-001',
          name: 'Cafe',
          dollarPrice: 2.5,
          costUsd: 1.2,
          initialStock: 12,
        },
      ]),
    );

    expect(result.created).toBe(1);
    expect(result.updated).toBe(0);
    expect(result.skipped).toBe(0);
    expect(result.errors).toEqual([]);
    expect(mockPrisma.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          code: 'CAF-001',
          name: 'Cafe',
          dollarPrice: 2.5,
          baseCost: 1.2,
          price: 100,
          organizationId: mockOrgId,
        }),
      }),
    );
    expect(mockPrisma.stock.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          idProduct: entity.id,
          existence: 0,
          organizationId: mockOrgId,
          companyId: mockCompanyId,
        }),
      }),
    );
    expect(mockPrisma.stockDet.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          observation: 'Saldo inicial',
          quantity: 12,
        }),
      }),
    );
  });

  test('genera un EAN-13 interno cuando el código viene vacío', async () => {
    mockPrisma.product.create.mockImplementation(
      async ({ data }: { data: { code: string; name: string } }) =>
        createTestProductEntity({ code: data.code, name: data.name }),
    );

    const result = await service.bulkImport(
      dto([{ name: 'Sin codigo', dollarPrice: 1 }]),
    );

    expect(result.created).toBe(1);
    const createdCode = mockPrisma.product.create.mock.calls[0][0].data
      .code as string;
    expect(createdCode.startsWith('200')).toBe(true);
    expect(isValidEan13(createdCode)).toBe(true);
  });

  test('omite códigos existentes en modo skip y los reporta', async () => {
    mockPrisma.product.findFirst.mockResolvedValue({
      id: '00000000-0000-0000-0000-000000000099',
      code: 'DUP-001',
      name: 'Existente',
      price: 40,
    });

    const result = await service.bulkImport(
      dto([{ code: 'DUP-001', name: 'Nuevo nombre', dollarPrice: 3 }], 'skip'),
    );

    expect(result.created).toBe(0);
    expect(result.skipped).toBe(1);
    expect(result.errors).toEqual([
      expect.objectContaining({
        row: 1,
        code: 'DUP-001',
        message: 'PRODUCT.CODE_EXISTS',
      }),
    ]);
    expect(mockPrisma.product.create).not.toHaveBeenCalled();
    expect(mockPrisma.product.update).not.toHaveBeenCalled();
  });

  test('actualiza nombre, precios y minStock en modo update', async () => {
    const existing = createTestProductEntity({
      code: 'UPD-001',
      name: 'Viejo',
      price: 40,
    });
    mockPrisma.product.findFirst.mockResolvedValue({
      id: existing.id,
      code: existing.code,
      name: existing.name,
      price: existing.price,
    });
    mockPrisma.product.findUnique.mockResolvedValue(existing);
    mockPrisma.product.update.mockResolvedValue({
      ...existing,
      name: 'Nuevo',
      dollarPrice: 5,
      minStock: 8,
    });

    const result = await service.bulkImport(
      dto(
        [
          {
            code: 'UPD-001',
            name: 'Nuevo',
            dollarPrice: 5,
            costUsd: 2,
            minStock: 8,
          },
        ],
        'update',
      ),
    );

    expect(result.updated).toBe(1);
    expect(result.created).toBe(0);
    expect(mockPrisma.product.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: existing.id },
        data: expect.objectContaining({
          name: 'Nuevo',
          dollarPrice: 5,
          baseCost: 2,
          minStock: 8,
          price: 200,
        }),
      }),
    );
  });

  test('asocia una categoría existente por nombre sin distinguir mayúsculas', async () => {
    mockPrisma.category.findFirst.mockResolvedValue({
      id: 'cat-1',
      name: 'Bebidas',
    });
    mockPrisma.product.create.mockResolvedValue(
      createTestProductEntity({ name: 'Jugo', code: 'JUG-1' }),
    );

    await service.bulkImport(
      dto([
        {
          code: 'JUG-1',
          name: 'Jugo',
          dollarPrice: 1,
          categoryName: 'bebidas',
        },
      ]),
    );

    expect(mockPrisma.category.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          name: { equals: 'bebidas', mode: 'insensitive' },
        }),
      }),
    );
    expect(mockPrisma.category.create).not.toHaveBeenCalled();
    expect(mockPrisma.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ idCategory: 'cat-1' }),
      }),
    );
  });

  test('crea la categoría faltante en plan negocio', async () => {
    mockPrisma.category.create.mockResolvedValue({
      id: 'cat-new',
      name: 'Snacks',
    });
    mockPrisma.product.create.mockResolvedValue(
      createTestProductEntity({ name: 'Papa', code: 'PAP-1' }),
    );

    await service.bulkImport(
      dto([
        {
          code: 'PAP-1',
          name: 'Papa',
          dollarPrice: 1,
          categoryName: 'Snacks',
        },
      ]),
    );

    expect(mockPrisma.category.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Snacks',
          organizationId: mockOrgId,
        }),
      }),
    );
    expect(mockPrisma.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ idCategory: 'cat-new' }),
      }),
    );
  });

  test('en plan basico no crea categoría faltante y deja el producto sin categoría', async () => {
    mockPlanName = 'basico';
    mockPrisma.product.create.mockResolvedValue(
      createTestProductEntity({ name: 'Papa', code: 'PAP-1' }),
    );

    const result = await service.bulkImport(
      dto([
        {
          code: 'PAP-1',
          name: 'Papa',
          dollarPrice: 1,
          categoryName: 'Snacks',
        },
      ]),
    );

    expect(result.created).toBe(1);
    expect(mockPrisma.category.create).not.toHaveBeenCalled();
    expect(mockPrisma.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.not.objectContaining({ idCategory: 'cat-new' }),
      }),
    );
  });

  test('registra error de fila si falta el nombre y continúa con las demás', async () => {
    mockPrisma.product.create.mockResolvedValue(
      createTestProductEntity({ name: 'Ok', code: 'OK-1' }),
    );

    const result = await service.bulkImport(
      dto([
        { code: 'BAD-1', name: '  ', dollarPrice: 1 },
        { code: 'OK-1', name: 'Ok', dollarPrice: 2 },
      ]),
    );

    expect(result.created).toBe(1);
    expect(result.errors).toEqual([
      expect.objectContaining({
        row: 1,
        code: 'BAD-1',
        message: 'PRODUCT.IMPORT_NAME_REQUIRED',
      }),
    ]);
  });

  test('registra error de fila si dollarPrice es negativo', async () => {
    const result = await service.bulkImport(
      dto([{ code: 'NEG-1', name: 'Negativo', dollarPrice: -1 }]),
    );

    expect(result.created).toBe(0);
    expect(result.errors[0]).toMatchObject({
      row: 1,
      code: 'NEG-1',
      message: 'PRODUCT.IMPORT_PRICE_INVALID',
    });
  });
});
