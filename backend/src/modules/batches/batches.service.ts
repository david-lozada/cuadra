import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../../modules/tenant/context.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { UpdateBatchDto } from './dto/update-batch.dto';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/errors';

const batchInclude = {
  supplier: { select: { id: true, companyName: true } },
} satisfies Prisma.BatchInclude;

type BatchRecord = Prisma.BatchGetPayload<{ include: typeof batchInclude }>;

function calendarDate(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function parseCalendarDate(
  value: string | null | undefined,
): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
}

function serializeBatch(batch: BatchRecord) {
  return {
    ...batch,
    invoiceDate: calendarDate(batch.invoiceDate),
    supplier: batch.supplier
      ? { id: batch.supplier.id, companyName: batch.supplier.companyName }
      : null,
  };
}

@Injectable()
export class BatchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contextService: ContextService,
  ) {}

  private async assertSupplier(
    supplierId: string | null | undefined,
  ): Promise<void> {
    if (!supplierId) return;
    const supplier = await this.prisma.supplier.findFirst({
      where: { id: supplierId, deletedAt: null, available: true },
      select: { id: true },
    });
    if (!supplier) {
      throw new AppException('BATCH_001', HttpStatus.BAD_REQUEST);
    }
  }

  async create(dto: CreateBatchDto) {
    const ctx = this.contextService?.getCurrent();
    const orgId = ctx?.organizationId;
    await this.assertSupplier(dto.supplierId);
    const batch = await this.prisma.batch.create({
      data: {
        code: dto.code,
        description: dto.description ?? null,
        invoiceNumber: dto.invoiceNumber ?? null,
        invoiceControlNumber: dto.invoiceControlNumber ?? null,
        invoiceDate: parseCalendarDate(dto.invoiceDate) ?? null,
        supplierId: dto.supplierId ?? null,
        organizationId: orgId!,
      },
      include: batchInclude,
    });
    return { data: serializeBatch(batch), message: 'BATCH.CREATED' };
  }

  async findAll(page = 1, limit = 20, search?: string) {
    const skip = (page - 1) * limit;
    const where: Prisma.BatchWhereInput = {};
    if (search) {
      where.OR = [
        { code: { contains: search } },
        { invoiceNumber: { contains: search } },
        { invoiceControlNumber: { contains: search } },
        { supplier: { companyName: { contains: search } } },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.batch.findMany({
        where,
        skip,
        take: limit,
        include: batchInclude,
      }),
      this.prisma.batch.count({ where }),
    ]);
    return { data: rows.map(serializeBatch), total, page, limit };
  }

  async findOne(id: string) {
    const batch = await this.prisma.batch.findUnique({
      where: { id },
      include: batchInclude,
    });
    if (!batch) throw new NotFoundException('BATCH.NOT_FOUND');
    return serializeBatch(batch);
  }

  async update(id: string, dto: UpdateBatchDto) {
    await this.findOne(id);
    if (dto.supplierId !== undefined) {
      await this.assertSupplier(dto.supplierId);
    }
    const data: Prisma.BatchUpdateInput = {};
    if (dto.code !== undefined) data.code = dto.code;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.invoiceNumber !== undefined) data.invoiceNumber = dto.invoiceNumber;
    if (dto.invoiceControlNumber !== undefined) {
      data.invoiceControlNumber = dto.invoiceControlNumber;
    }
    if (dto.invoiceDate !== undefined) {
      data.invoiceDate = parseCalendarDate(dto.invoiceDate) ?? null;
    }
    if (dto.supplierId !== undefined) {
      data.supplier = dto.supplierId
        ? { connect: { id: dto.supplierId } }
        : { disconnect: true };
    }
    const batch = await this.prisma.batch.update({
      where: { id },
      data,
      include: batchInclude,
    });
    return { data: serializeBatch(batch), message: 'BATCH.UPDATED' };
  }

  async remove(id: string) {
    const batch = await this.findOne(id);
    await this.prisma.batch.delete({ where: { id } });
    return { data: batch, message: 'BATCH.DELETED' };
  }
}
