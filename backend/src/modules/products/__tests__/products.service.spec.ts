import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ProductsService } from '../products.service';
import { isValidEan13 } from '../barcode';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { CacheService } from '../../../shared/cache/cache.service';
import { ContextService } from '../../tenant/context.service';
import {
  createTestProductDto,
  createTestProductEntity,
} from './fixtures/product.fixture';

describe('ProductsService', () => {
  let service: ProductsService;

  const mockOrgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const mockCompanyId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const mockSupplierId = 'ssssssss-ssss-ssss-ssss-ssssssssssss';
  const mockBatchId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  let mockPlanName: string | undefined;
  let mockContextCompanyId: string | undefined;
  const mockContext = {
    getCurrent: () => ({
      organizationId: mockOrgId,
      companyId: mockContextCompanyId,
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
      delete: jest.fn(),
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
    supplier: {
      findFirst: jest.fn(),
    },
    batch: {
      findFirst: jest.fn(),
    },
    exchangeRateDay: {
      findFirst: jest.fn().mockResolvedValue(null),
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
    mockPlanName = undefined;
    mockContextCompanyId = undefined;
    mockPrisma.product.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma),
    );
  });

  describe('create()', () => {
    test('debe crear un producto y retornar data + mensaje', async () => {
      const dto = createTestProductDto({ name: 'Laptop' });
      const entity = createTestProductEntity({ name: 'Laptop' });
      mockPrisma.product.create.mockResolvedValue(entity);

      const result = await service.create(dto);

      expect(mockPrisma.product.create).toHaveBeenCalledTimes(1);
      expect(result.data).toBeDefined();
      expect(result.data.name).toBe('Laptop');
      expect(result.message).toBe('PRODUCT.CREATED');
    });

    test('con initialStock > 0 crea Stock en la empresa activa, actualiza totalExistence y registra Saldo inicial', async () => {
      mockContextCompanyId = mockCompanyId;
      mockPlanName = 'negocio';
      const dto = {
        ...createTestProductDto({ name: 'Cafe' }),
        initialStock: 8,
        initialSupplierId: mockSupplierId,
        initialBatchId: mockBatchId,
      };
      const entity = createTestProductEntity({ name: 'Cafe' });
      const stockId = '00000000-0000-0000-0000-0000000000aa';
      mockPrisma.supplier.findFirst.mockResolvedValue({ id: mockSupplierId });
      mockPrisma.batch.findFirst.mockResolvedValue({ id: mockBatchId });
      mockPrisma.product.create.mockResolvedValue(entity);
      mockPrisma.stock.create.mockResolvedValue({
        id: stockId,
        existence: 0,
      });
      mockPrisma.stock.update.mockResolvedValue({ id: stockId, existence: 8 });
      mockPrisma.stock.aggregate.mockResolvedValue({ _sum: { existence: 8 } });
      mockPrisma.product.update.mockResolvedValue({
        ...entity,
        totalExistence: 8,
      });
      mockPrisma.stockDet.create.mockResolvedValue({});
      mockPrisma.product.findUniqueOrThrow.mockResolvedValue({
        ...entity,
        totalExistence: 8,
      });

      const result = await service.create(dto);

      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(mockPrisma.stock.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            idProduct: entity.id,
            idSupplier: mockSupplierId,
            idBatch: mockBatchId,
            existence: 0,
            organizationId: mockOrgId,
            companyId: mockCompanyId,
          }),
        }),
      );
      expect(mockPrisma.product.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: entity.id },
          data: expect.objectContaining({ totalExistence: 8 }),
        }),
      );
      expect(mockPrisma.stockDet.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            idStock: stockId,
            quantity: 8,
            observation: 'Saldo inicial',
          }),
        }),
      );
      expect(result.data.totalExistence).toBe(8);
    });

    test('con initialStock 0 no crea fila de Stock', async () => {
      const dto = { ...createTestProductDto(), initialStock: 0 };
      const entity = createTestProductEntity();
      mockPrisma.product.create.mockResolvedValue(entity);

      await service.create(dto);

      expect(mockPrisma.stock.create).not.toHaveBeenCalled();
      expect(mockPrisma.stockDet.create).not.toHaveBeenCalled();
    });

    test('sin initialStock no crea fila de Stock', async () => {
      const dto = createTestProductDto();
      const entity = createTestProductEntity();
      mockPrisma.product.create.mockResolvedValue(entity);

      await service.create(dto);

      expect(mockPrisma.stock.create).not.toHaveBeenCalled();
      expect(mockPrisma.stockDet.create).not.toHaveBeenCalled();
    });

    test('rechaza initialBatchId en plan basico', async () => {
      mockPlanName = 'basico';
      const dto = {
        ...createTestProductDto(),
        initialStock: 3,
        initialBatchId: mockBatchId,
      };

      await expect(service.create(dto)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(mockPrisma.product.create).not.toHaveBeenCalled();
    });

    test('lanza ConflictException si otro producto activo ya usa el código', async () => {
      mockPrisma.product.findFirst.mockResolvedValue({
        id: '00000000-0000-0000-0000-000000000099',
        code: 'TEST-001',
      });

      await expect(
        service.create(createTestProductDto()),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockPrisma.product.create).not.toHaveBeenCalled();
    });

    test('compara el código recortado e ignora mayúsculas al validar duplicados', async () => {
      mockPrisma.product.findFirst.mockResolvedValue({
        id: '00000000-0000-0000-0000-000000000099',
        code: 'prod-001',
      });

      await expect(
        service.create(createTestProductDto({ code: '  PROD-001  ' })),
      ).rejects.toMatchObject({ message: 'PRODUCT.CODE_EXISTS' });
      expect(mockPrisma.product.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            available: true,
            code: { equals: 'PROD-001', mode: 'insensitive' },
          }),
        }),
      );
    });

    test('permite initialBatchId en plan negocio', async () => {
      mockPlanName = 'negocio';
      const dto = {
        ...createTestProductDto(),
        initialStock: 3,
        initialBatchId: mockBatchId,
      };
      const entity = createTestProductEntity();
      mockPrisma.batch.findFirst.mockResolvedValue({ id: mockBatchId });
      mockPrisma.product.create.mockResolvedValue(entity);
      mockPrisma.stock.create.mockResolvedValue({
        id: '00000000-0000-0000-0000-0000000000aa',
        existence: 0,
      });
      mockPrisma.stock.update.mockResolvedValue({});
      mockPrisma.stock.aggregate.mockResolvedValue({ _sum: { existence: 3 } });
      mockPrisma.product.update.mockResolvedValue({
        ...entity,
        totalExistence: 3,
      });
      mockPrisma.stockDet.create.mockResolvedValue({});
      mockPrisma.product.findUniqueOrThrow.mockResolvedValue({
        ...entity,
        totalExistence: 3,
      });

      await expect(service.create(dto)).resolves.toMatchObject({
        message: 'PRODUCT.CREATED',
      });
      expect(mockPrisma.stock.create).toHaveBeenCalled();
    });
  });

  describe('findAll()', () => {
    test('debe retornar lista paginada de productos', async () => {
      const entities = [
        createTestProductEntity(),
        createTestProductEntity({ name: 'Product 2' }),
      ];
      mockPrisma.product.findMany.mockResolvedValue(entities);
      mockPrisma.product.count.mockResolvedValue(2);

      const result = await service.findAll();

      expect(mockPrisma.product.findMany).toHaveBeenCalledTimes(1);
      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
    });

    test('debe filtrar por búsqueda cuando se pasa search', async () => {
      mockPrisma.product.findMany.mockResolvedValue([]);
      mockPrisma.product.count.mockResolvedValue(0);

      await service.findAll(1, 20, 'Laptop');

      expect(mockPrisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            available: true,
            OR: expect.arrayContaining([
              expect.objectContaining({ name: { contains: 'Laptop' } }),
            ]),
          }),
        }),
      );
    });

    test('incluye productos inactivos cuando includeUnavailable es true', async () => {
      mockPrisma.product.findMany.mockResolvedValue([]);
      mockPrisma.product.count.mockResolvedValue(0);

      await service.findAll(1, 20, undefined, true);

      expect(mockPrisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
        }),
      );
    });
  });

  describe('findAllWithStock()', () => {
    test('suma stocks.existence y conserva code y precios numéricos', async () => {
      mockPrisma.product.findMany.mockResolvedValue([
        {
          id: '00000000-0000-0000-0000-000000000001',
          code: 'PROD-001',
          name: 'Laptop HP ProBook 450',
          price: '45000.0000',
          dollarPrice: '750.0000',
          baseCost: null,
          margin: 20,
          minStock: 12,
          available: true,
          organizationId: mockOrgId,
          tax: { id: 'tax-1', name: 'IVA 16%', percentage: 16 },
          brand: null,
          category: null,
          stocks: [{ existence: 10 }, { existence: 5 }],
        },
      ]);
      mockPrisma.product.count.mockResolvedValue(1);

      const result = await service.findAllWithStock();
      const row = result.data[0] as unknown as {
        code?: string;
        stock: number;
        price: number;
        dollarPrice?: number | null;
        baseCost?: number | null;
        minStock?: number;
      };

      expect(result.data).toHaveLength(1);
      expect(row.code).toBe('PROD-001');
      expect(row.stock).toBe(15);
      expect(row.price).toBe(45000);
      expect(row.dollarPrice).toBe(750);
      expect(row.baseCost).toBeNull();
      expect(row.minStock).toBe(12);
      expect(result.total).toBe(1);
    });

    test('omite available:true cuando includeUnavailable es true', async () => {
      mockPrisma.product.findMany.mockResolvedValue([]);
      mockPrisma.product.count.mockResolvedValue(0);

      await service.findAllWithStock(1, 20, true);

      expect(mockPrisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { organizationId: mockOrgId },
        }),
      );
    });
  });

  describe('findOne()', () => {
    test('debe retornar un producto por ID', async () => {
      const entity = createTestProductEntity({ name: 'Found Product' });
      mockPrisma.product.findUnique.mockResolvedValue(entity);

      const result = await service.findOne(entity.id);

      expect(result.name).toBe('Found Product');
    });

    test('debe lanzar error si no existe el producto', async () => {
      mockPrisma.product.findUnique.mockResolvedValue(null);

      await expect(
        service.findOne('00000000-0000-0000-0000-000000000999'),
      ).rejects.toThrow();
    });
  });

  describe('update()', () => {
    test('debe actualizar un producto existente', async () => {
      const existing = createTestProductEntity({ name: 'Old Name' });
      mockPrisma.product.findUnique.mockResolvedValue(existing);
      mockPrisma.product.update.mockResolvedValue({
        ...existing,
        name: 'New Name',
        price: 200,
      });

      const result = await service.update(existing.id, {
        name: 'New Name',
        price: 200,
      });

      expect(mockPrisma.product.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: existing.id },
          data: expect.objectContaining({ name: 'New Name', price: 200 }),
        }),
      );
      expect(result.data).toBeDefined();
    });

    test('lanza ConflictException si el código actualizado ya lo usa otro producto activo', async () => {
      const existing = createTestProductEntity({ code: 'OLD-001' });
      mockPrisma.product.findUnique.mockResolvedValue(existing);
      mockPrisma.product.findFirst.mockResolvedValue({
        id: '00000000-0000-0000-0000-000000000088',
        code: 'TAKEN-001',
      });

      await expect(
        service.update(existing.id, { code: 'TAKEN-001' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockPrisma.product.update).not.toHaveBeenCalled();
    });

    test('permite conservar el mismo código del producto en edición', async () => {
      const existing = createTestProductEntity({ code: 'KEEP-001' });
      mockPrisma.product.findUnique.mockResolvedValue(existing);
      mockPrisma.product.findFirst.mockResolvedValue(null);
      mockPrisma.product.update.mockResolvedValue(existing);

      await service.update(existing.id, { code: 'KEEP-001' });

      expect(mockPrisma.product.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { not: existing.id },
            code: { equals: 'KEEP-001', mode: 'insensitive' },
          }),
        }),
      );
      expect(mockPrisma.product.update).toHaveBeenCalled();
    });
  });

  describe('generateBarcode()', () => {
    test('devuelve un EAN-13 interno con prefijo 200 y dígito de control válido', async () => {
      mockPrisma.product.findFirst.mockResolvedValue(null);

      const result = await service.generateBarcode();

      expect(result.format).toBe('EAN13');
      expect(result.code).toHaveLength(13);
      expect(result.code.startsWith('200')).toBe(true);
      expect(isValidEan13(result.code)).toBe(true);
    });

    test('reintenta cuando el código generado ya existe en la organización', async () => {
      mockPrisma.product.findFirst
        .mockResolvedValueOnce({
          id: '00000000-0000-0000-0000-000000000077',
          code: '2000000000000',
        })
        .mockResolvedValueOnce(null);

      const result = await service.generateBarcode();

      expect(mockPrisma.product.findFirst).toHaveBeenCalledTimes(2);
      expect(isValidEan13(result.code)).toBe(true);
      expect(result.code.startsWith('200')).toBe(true);
    });
  });

  describe('C6 BCV guard', () => {
    test('no escribe price 0 cuando dollarPrice=10 y la tasa BCV es 0', async () => {
      mockPrisma.exchangeRateDay.findFirst.mockResolvedValue({
        rateBcvUsd: 0,
      });
      await expect(
        service.create({
          code: 'P-BCV',
          name: 'Sin tasa',
          price: 0,
          dollarPrice: 10,
        }),
      ).rejects.toMatchObject({ errorCode: 'PRODUCT_003' });
      expect(mockPrisma.product.create).not.toHaveBeenCalled();
    });

    test('en update conserva el price existente si BCV es 0', async () => {
      const existing = createTestProductEntity({ price: 450 });
      mockPrisma.product.findUnique.mockResolvedValue(existing);
      mockPrisma.exchangeRateDay.findFirst.mockResolvedValue({
        rateBcvUsd: 0,
      });
      mockPrisma.product.update.mockResolvedValue({
        ...existing,
        dollarPrice: 10,
      });

      await service.update(existing.id, { price: 0, dollarPrice: 10 });
      expect(mockPrisma.product.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ price: 450 }),
        }),
      );
    });
  });

  describe('remove()', () => {
    test('debe hacer soft-delete de un producto (available: false)', async () => {
      const entity = createTestProductEntity();
      mockPrisma.product.findUnique.mockResolvedValue(entity);
      mockPrisma.product.update.mockResolvedValue({
        ...entity,
        available: false,
      });

      const result = await service.remove(entity.id);

      expect(mockPrisma.product.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: entity.id },
          data: expect.objectContaining({ available: false }),
        }),
      );
      expect(result.data).toBeDefined();
    });
  });
});
