import {
  ForbiddenException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AppException } from '../../common/errors';
import { PLAN_ORDER } from '../../common/plans/plan-catalog';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../../modules/tenant/context.service';
import { CreateStockDto } from './dto/create-stock.dto';
import { UpdateStockDto } from './dto/update-stock.dto';
import {
  issueProductStock,
  lockProductStocks,
  recordMovement,
  restoreSaleStock,
  StockMovementType,
  StockReferenceType,
} from './stock-movement';
import {
  companyScopeWhere,
  companyStockWhere,
} from '../companies/company-scope';

const stockInclude = {
  product: true,
  supplier: true,
  batch: true,
} satisfies Prisma.StockInclude;

function kardexDocument(
  referenceType: string | null,
  observation: string | null,
): 'sale' | 'purchase' | 'opening' | 'adjustment' {
  if (referenceType === StockReferenceType.Sale) return 'sale';
  if (referenceType === StockReferenceType.PurchaseOrder) return 'purchase';
  if (observation === 'Saldo inicial') return 'opening';
  return 'adjustment';
}

@Injectable()
export class StocksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contextService: ContextService,
  ) {}

  private async recalcTotalExistence(
    productId: string,
    tx: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const result = await tx.stock.aggregate({
      where: { idProduct: productId, available: true, deletedAt: null },
      _sum: { existence: true },
    });
    await tx.product.update({
      where: { id: productId },
      data: { totalExistence: result._sum.existence ?? 0 },
    });
  }

  issue(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      productId: string;
      quantity: number;
      referenceId: string;
      observation?: string;
      companyId?: string;
    },
  ) {
    return issueProductStock(tx, {
      ...input,
      companyId: input.companyId ?? this.contextService.getCurrent()?.companyId,
      referenceType: StockReferenceType.Sale,
    });
  }

  restoreSale(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      saleId: string;
      lines: Array<{ productId: string; quantity: number }>;
      observation?: string;
      companyId?: string;
    },
  ) {
    return restoreSaleStock(tx, {
      ...input,
      companyId: input.companyId ?? this.contextService.getCurrent()?.companyId,
    });
  }

  receive(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      productId: string;
      stockId: string;
      quantity: number;
      purchaseOrderId: string;
      observation?: string;
    },
  ) {
    return recordMovement(tx, {
      organizationId: input.organizationId,
      productId: input.productId,
      stockId: input.stockId,
      type: StockMovementType.Entry,
      quantity: input.quantity,
      referenceType: StockReferenceType.PurchaseOrder,
      referenceId: input.purchaseOrderId,
      observation: input.observation,
      purchaseOrderId: input.purchaseOrderId,
    });
  }

  async getAlerts(threshold?: number) {
    const ctx = this.contextService?.getCurrent();
    const orgId = ctx?.organizationId;
    const products = await this.prisma.product.findMany({
      where: {
        organizationId: orgId!,
        available: true,
      },
      select: {
        id: true,
        name: true,
        price: true,
        totalExistence: true,
        minStock: true,
        stocks: {
          where: companyStockWhere(ctx?.companyId),
          select: { existence: true },
        },
      },
    });
    return products
      .map((product) => ({
        ...product,
        totalExistence: ctx?.companyId
          ? product.stocks.reduce((sum, row) => sum + row.existence, 0)
          : product.totalExistence,
      }))
      .filter((product) => {
        const min =
          threshold != null && Number.isFinite(threshold)
            ? threshold
            : (product.minStock ?? 5);
        return product.totalExistence <= min;
      })
      .sort((a, b) => a.totalExistence - b.totalExistence)
      .slice(0, 10);
  }

  private assertBatchAssignmentAllowed(idBatch?: string) {
    if (!idBatch) return;
    const ctx = this.contextService?.getCurrent();
    if (ctx?.isSuperAdmin || ctx?.systemRole === 'master') return;
    const planName = ctx?.plan?.name;
    const current = planName ? PLAN_ORDER[planName] : undefined;
    if (current === undefined || current < PLAN_ORDER.negocio) {
      throw new ForbiddenException('PLAN.UPGRADE_REQUIRED');
    }
  }

  async create(dto: CreateStockDto) {
    const ctx = this.contextService?.getCurrent();
    const orgId = ctx?.organizationId;
    if (!orgId) throw new Error('No organization context');
    this.assertBatchAssignmentAllowed(dto.idBatch);
    if (dto.existence < 0) {
      throw new AppException('STOCK_001', HttpStatus.BAD_REQUEST);
    }

    const stock = await this.prisma.$transaction(async (tx) => {
      const created = await tx.stock.create({
        data: {
          idProduct: dto.idProduct,
          idSupplier: dto.idSupplier,
          idBatch: dto.idBatch,
          existence: 0,
          organizationId: orgId,
          companyId: ctx?.companyId,
        },
      });
      if (dto.existence !== 0) {
        const delta = dto.existence;
        await recordMovement(tx, {
          organizationId: orgId,
          productId: dto.idProduct,
          stockId: created.id,
          type: delta > 0 ? StockMovementType.Entry : StockMovementType.Exit,
          quantity: Math.abs(delta),
          referenceType: StockReferenceType.Stock,
          referenceId: created.id,
          observation: 'Ajuste manual',
        });
      }
      return tx.stock.findUniqueOrThrow({
        where: { id: created.id },
        include: stockInclude,
      });
    });
    return { data: stock, message: 'STOCK.CREATED' };
  }

  async findKardex(productId: string, page = 1, limit = 20) {
    const orgId = this.contextService?.getCurrent()?.organizationId;
    if (!orgId) throw new Error('No organization context');
    const skip = (page - 1) * limit;
    const where: Prisma.StockDetWhereInput = {
      balanceAfter: { not: null },
      stock: {
        idProduct: productId,
        organizationId: orgId,
        deletedAt: null,
        ...companyScopeWhere(this.contextService.getCurrent()?.companyId),
      },
    };
    const [rows, total] = await Promise.all([
      this.prisma.stockDet.findMany({
        where,
        include: {
          stock: { include: { batch: { select: { code: true } } } },
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.stockDet.count({ where }),
    ]);

    return {
      data: rows.map((row) => ({
        id: row.id,
        createdAt: row.createdAt,
        type: row.type,
        quantity: row.quantity,
        entry: row.type === StockMovementType.Exit ? null : row.quantity,
        exit: row.type === StockMovementType.Exit ? row.quantity : null,
        balanceAfter: row.balanceAfter,
        observation: row.observation,
        referenceType: row.referenceType,
        batchCode: row.stock.batch?.code ?? null,
        document: kardexDocument(row.referenceType, row.observation),
      })),
      total,
      page,
      limit,
    };
  }

  async findAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.stock.findMany({
        where: {
          available: true,
          ...companyScopeWhere(this.contextService.getCurrent()?.companyId),
        },
        include: {
          product: true,
          supplier: true,
          batch: true,
          stockDets: true,
        },
        skip,
        take: limit,
      }),
      this.prisma.stock.count({
        where: {
          available: true,
          ...companyScopeWhere(this.contextService.getCurrent()?.companyId),
        },
      }),
    ]);
    return { data, total, page, limit };
  }

  async findOne(id: string) {
    const stock = await this.prisma.stock.findFirst({
      where: {
        id,
        ...companyScopeWhere(this.contextService.getCurrent()?.companyId),
      },
      include: { product: true, supplier: true, batch: true, stockDets: true },
    });
    if (!stock) throw new NotFoundException('STOCK.NOT_FOUND');
    return stock;
  }

  async update(id: string, dto: UpdateStockDto) {
    const orgId = this.contextService?.getCurrent()?.organizationId;
    if (!orgId) throw new Error('No organization context');
    this.assertBatchAssignmentAllowed(dto.idBatch);
    if (dto.existence !== undefined && dto.existence < 0) {
      throw new AppException('STOCK_001', HttpStatus.BAD_REQUEST);
    }
    const { existence, ...rest } = dto;
    const data = Object.fromEntries(
      Object.entries(rest).filter(([, value]) => value !== undefined),
    );

    const stock = await this.prisma.$transaction(async (tx) => {
      const before = await tx.stock.findFirst({
        where: { id, organizationId: orgId, deletedAt: null },
      });
      if (!before) throw new NotFoundException('STOCK.NOT_FOUND');

      const nextProductId = rest.idProduct ?? before.idProduct;
      const productIds = [...new Set([before.idProduct, nextProductId])].sort();
      for (const productId of productIds) {
        await lockProductStocks(
          tx,
          orgId,
          productId,
          before.companyId ?? undefined,
        );
      }

      const locked = await tx.stock.findFirst({
        where: { id, organizationId: orgId, deletedAt: null },
      });
      if (!locked) throw new NotFoundException('STOCK.NOT_FOUND');

      if (Object.keys(data).length > 0) {
        await tx.stock.update({ where: { id }, data });
      }
      if (existence !== undefined && existence !== locked.existence) {
        if (existence < 0) {
          throw new AppException('STOCK_001', HttpStatus.BAD_REQUEST);
        }
        const delta = existence - locked.existence;
        if (locked.existence + delta < 0) {
          throw new AppException('STOCK_001', HttpStatus.BAD_REQUEST);
        }
        await recordMovement(tx, {
          organizationId: locked.organizationId,
          productId: nextProductId,
          stockId: id,
          type: delta > 0 ? StockMovementType.Entry : StockMovementType.Exit,
          quantity: Math.abs(delta),
          referenceType: StockReferenceType.Stock,
          referenceId: id,
          observation: 'Ajuste manual',
        });
      }
      if (nextProductId !== before.idProduct) {
        await this.recalcTotalExistence(before.idProduct, tx);
        if (existence === undefined || existence === locked.existence) {
          await this.recalcTotalExistence(nextProductId, tx);
        }
      }
      return tx.stock.findUniqueOrThrow({
        where: { id },
        include: stockInclude,
      });
    });
    return { data: stock, message: 'STOCK.UPDATED' };
  }

  async remove(id: string) {
    const stock = await this.findOne(id);
    await this.prisma.stock.update({
      where: { id },
      data: { available: false },
    });
    await this.recalcTotalExistence(stock.idProduct);
    return { data: stock, message: 'STOCK.DELETED' };
  }
}
