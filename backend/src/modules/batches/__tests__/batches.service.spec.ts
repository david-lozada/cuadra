import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus } from '@nestjs/common';
import { BatchesService } from '../batches.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { CreateBatchDto } from '../dto/create-batch.dto';
import { UpdateBatchDto } from '../dto/update-batch.dto';

describe('BatchesService', () => {
  let service: BatchesService;

  const mockOrgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const batchId = '00000000-0000-0000-0000-000000000010';
  const supplierId = '00000000-0000-0000-0000-000000000020';
  const mockContext = { getCurrent: () => ({ organizationId: mockOrgId }) };

  const storedBatch = {
    id: batchId,
    code: 'L-001',
    description: 'Lote inicial',
    invoiceNumber: 'F-100',
    invoiceControlNumber: '00-000123',
    invoiceDate: new Date('2026-12-15T00:00:00.000Z'),
    supplierId,
    organizationId: mockOrgId,
    supplier: { id: supplierId, companyName: 'Distribuidora Polar C.A.' },
  };

  const mockPrisma = {
    batch: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    supplier: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BatchesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ContextService, useValue: mockContext },
      ],
    }).compile();

    service = module.get(BatchesService);
    jest.clearAllMocks();
  });

  describe('create()', () => {
    test('debe crear un lote con factura, control, fecha y proveedor', async () => {
      mockPrisma.supplier.findFirst.mockResolvedValue({ id: supplierId });
      mockPrisma.batch.create.mockResolvedValue(storedBatch);

      const dto = {
        code: 'L-001',
        description: 'Lote inicial',
        invoiceNumber: 'F-100',
        invoiceControlNumber: '00-000123',
        invoiceDate: '2026-12-15',
        supplierId,
      } as CreateBatchDto;

      const result = await service.create(dto);

      expect(mockPrisma.supplier.findFirst).toHaveBeenCalledWith({
        where: { id: supplierId, deletedAt: null, available: true },
        select: { id: true },
      });
      expect(mockPrisma.batch.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            invoiceNumber: 'F-100',
            invoiceControlNumber: '00-000123',
            invoiceDate: new Date('2026-12-15T00:00:00.000Z'),
            supplierId,
            organizationId: mockOrgId,
          }),
        }),
      );
      expect(result.data.invoiceDate).toBe('2026-12-15');
      expect(result.data.supplier).toEqual({
        id: supplierId,
        companyName: 'Distribuidora Polar C.A.',
      });
    });

    test('debe lanzar BATCH_001 si el proveedor no existe o no pertenece a la org', async () => {
      mockPrisma.supplier.findFirst.mockResolvedValue(null);

      await expect(
        service.create({
          code: 'L-002',
          supplierId,
        } as CreateBatchDto),
      ).rejects.toMatchObject({
        errorCode: 'BATCH_001',
        status: HttpStatus.BAD_REQUEST,
      });
      expect(mockPrisma.batch.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll()', () => {
    test('debe buscar por código, factura, control y nombre de proveedor', async () => {
      mockPrisma.batch.findMany.mockResolvedValue([storedBatch]);
      mockPrisma.batch.count.mockResolvedValue(1);

      const result = await service.findAll(1, 20, 'F-100');

      expect(mockPrisma.batch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { code: { contains: 'F-100' } },
              { invoiceNumber: { contains: 'F-100' } },
              { invoiceControlNumber: { contains: 'F-100' } },
              { supplier: { companyName: { contains: 'F-100' } } },
            ],
          },
        }),
      );
      expect(result.data[0].invoiceNumber).toBe('F-100');
      expect(result.data[0].supplier?.companyName).toBe(
        'Distribuidora Polar C.A.',
      );
    });
  });

  describe('update()', () => {
    test('debe actualizar los campos de factura y proveedor', async () => {
      mockPrisma.batch.findUnique.mockResolvedValue(storedBatch);
      mockPrisma.supplier.findFirst.mockResolvedValue({ id: supplierId });
      mockPrisma.batch.update.mockResolvedValue({
        ...storedBatch,
        invoiceNumber: 'F-200',
      });

      const result = await service.update(batchId, {
        invoiceNumber: 'F-200',
        supplierId,
      } as UpdateBatchDto);

      expect(mockPrisma.batch.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            invoiceNumber: 'F-200',
            supplier: { connect: { id: supplierId } },
          }),
        }),
      );
      expect(result.data.invoiceNumber).toBe('F-200');
    });

    test('debe limpiar factura, control, fecha y proveedor cuando llegan null', async () => {
      mockPrisma.batch.findUnique.mockResolvedValue(storedBatch);
      mockPrisma.batch.update.mockResolvedValue({
        ...storedBatch,
        invoiceNumber: null,
        invoiceControlNumber: null,
        invoiceDate: null,
        supplierId: null,
        supplier: null,
      });

      const result = await service.update(batchId, {
        invoiceNumber: null,
        invoiceControlNumber: null,
        invoiceDate: null,
        supplierId: null,
      } as UpdateBatchDto);

      expect(mockPrisma.supplier.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.batch.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            invoiceNumber: null,
            invoiceControlNumber: null,
            invoiceDate: null,
            supplier: { disconnect: true },
          }),
        }),
      );
      expect(result.data.invoiceNumber).toBeNull();
      expect(result.data.supplier).toBeNull();
    });

    test('debe lanzar BATCH_001 al asignar un proveedor inválido en edición', async () => {
      mockPrisma.batch.findUnique.mockResolvedValue(storedBatch);
      mockPrisma.supplier.findFirst.mockResolvedValue(null);

      await expect(
        service.update(batchId, { supplierId } as UpdateBatchDto),
      ).rejects.toMatchObject({
        errorCode: 'BATCH_001',
        status: HttpStatus.BAD_REQUEST,
      });
      expect(mockPrisma.batch.update).not.toHaveBeenCalled();
    });
  });
});
