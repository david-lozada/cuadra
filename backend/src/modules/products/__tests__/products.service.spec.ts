import { Test, TestingModule } from '@nestjs/testing';
import { ProductsService } from '../products.service';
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
  const mockContext = { getCurrent: () => ({ organizationId: mockOrgId }) };
  const mockCache = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
    delByPrefix: jest.fn().mockResolvedValue(undefined),
  };

  const mockPrisma = {
    product: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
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
