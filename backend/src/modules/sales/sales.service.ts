import { Injectable } from '@nestjs/common';
import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../tenant/context.service';
import { CreateSaleDto } from './dto/create-sale.dto';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { AppException } from '../../common/errors';
import { ROLE_LEVEL } from '../../common/decorators/min-level.decorator';
import { SaleStatus, SALE_STATUS_META } from '../../common/types/statuses';
import { AuditLogService } from '../audit-log/audit-log.service';
import { DashboardService } from '../dashboard/dashboard.service';
import { StocksService } from '../stocks/stocks.service';
import {
  ArApStatus,
  DEFAULT_DUE_DAYS,
  PaymentMethod,
} from '../../common/types/payment-method';
import {
  assertClientSaleMath,
  recalculateSaleMath,
  type ProductTaxSnapshot,
} from './sale-math';

@Injectable()
export class SalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: ContextService,
    private readonly auditLog: AuditLogService,
    private readonly dashboard: DashboardService,
    private readonly stocks: StocksService,
  ) {}

  private saleScope(orgId: string): {
    organizationId: string;
    companyId?: string;
  } {
    const companyId = this.context.getCurrent()?.companyId;
    return {
      organizationId: orgId,
      ...(companyId ? { companyId } : {}),
    };
  }

  private unpaidAmount(dto: CreateSaleDto, netDue: number): number {
    const payments = dto.payments ?? [];
    if (payments.length === 0) {
      return dto.paymentMethod === PaymentMethod.Credit ? netDue : 0;
    }
    const paidNow = payments
      .filter((p) => p.method !== PaymentMethod.Credit)
      .reduce((sum, p) => {
        if (p.currency === 'USD') {
          return sum + p.amount * (dto.exchangeRate || 0);
        }
        return sum + p.amount;
      }, 0);
    return Math.max(0, Math.round((netDue - paidNow) * 10000) / 10000);
  }

  private saleInclude = {
    details: true,
    customer: true,
    payments: true,
  } as const;

  private isUniqueViolation(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }

  private async findSaleByClientMutationId(
    organizationId: string,
    clientMutationId: string,
    tx: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    return tx.sale.findFirst({
      where: { organizationId, clientMutationId },
      include: this.saleInclude,
    });
  }

  private canOperateForeignSession(): boolean {
    const ctx = this.context.getCurrent();
    if (ctx?.isSuperAdmin) return true;
    const orgLevel = ROLE_LEVEL[ctx?.orgRole as keyof typeof ROLE_LEVEL] ?? 0;
    const systemLevel =
      ROLE_LEVEL[ctx?.systemRole as keyof typeof ROLE_LEVEL] ?? 0;
    return Math.max(orgLevel, systemLevel) >= ROLE_LEVEL.manager;
  }

  private async lockOpenRegisterSession(
    tx: Prisma.TransactionClient,
    organizationId: string,
    registerSessionId: string,
  ) {
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        organization_id: string;
        status: string;
        user_id: string;
        company_id: string | null;
      }>
    >`
      SELECT id, organization_id, status, user_id, company_id
      FROM caja_aperturas
      WHERE id = ${registerSessionId}::uuid
      FOR SHARE
    `;
    const session = rows[0];
    const ctx = this.context.getCurrent();
    const companyId = ctx?.companyId;
    const actorId = ctx?.userId;
    if (
      !session ||
      session.organization_id !== organizationId ||
      session.status !== 'abierta' ||
      (companyId && session.company_id && session.company_id !== companyId) ||
      (actorId &&
        session.user_id !== actorId &&
        !this.canOperateForeignSession())
    ) {
      throw new AppException('SALE_008', HttpStatus.CONFLICT);
    }
  }

  private async allocateSaleCode(
    tx: Prisma.TransactionClient,
    organizationId: string,
  ): Promise<string> {
    const rows = await tx.$queryRaw<Array<{ last_value: number }>>`
      INSERT INTO organization_counters (organization_id, last_value, updated_at)
      VALUES (${organizationId}::uuid, 1, CURRENT_TIMESTAMP)
      ON CONFLICT (organization_id)
      DO UPDATE SET
        last_value = organization_counters.last_value + 1,
        updated_at = CURRENT_TIMESTAMP
      RETURNING last_value
    `;
    const next = Number(rows[0]?.last_value ?? 1);
    return String(next).padStart(5, '0');
  }

  async create(
    dto: CreateSaleDto,
    options: { issueImmediately?: boolean } = {},
  ) {
    const orgId = this.context.getCurrent()?.organizationId;
    if (!orgId) throw new Error('No organization context');

    if (dto.clientMutationId) {
      const existing = await this.findSaleByClientMutationId(
        orgId,
        dto.clientMutationId,
      );
      if (existing) return existing;
    }

    const issueImmediately =
      options.issueImmediately === true || Boolean(dto.registerSessionId);

    if (issueImmediately && !dto.registerSessionId) {
      throw new AppException('SALE_008', HttpStatus.CONFLICT);
    }

    await this.assertSaleWithholdingCustomer(orgId, dto);

    try {
      let replayed = false;
      const sale = await this.prisma.$transaction(async (tx) => {
        if (dto.clientMutationId) {
          const existing = await this.findSaleByClientMutationId(
            orgId,
            dto.clientMutationId,
            tx,
          );
          if (existing) {
            replayed = true;
            return existing;
          }
        }

        if (dto.registerSessionId) {
          await this.lockOpenRegisterSession(tx, orgId, dto.registerSessionId);
        }

        const productIds = [
          ...new Set(dto.items.map((item) => item.productId)),
        ];
        const products = await tx.product.findMany({
          where: { id: { in: productIds }, organizationId: orgId },
          include: { tax: true },
        });
        const snapshots = new Map<string, ProductTaxSnapshot>(
          products.map((product) => [
            product.id,
            {
              id: product.id,
              baseCost:
                product.baseCost == null ? null : Number(product.baseCost),
              taxName: product.tax?.name ?? null,
              taxPercentage:
                product.tax?.percentage == null
                  ? null
                  : Number(product.tax.percentage),
            },
          ]),
        );
        const computed = recalculateSaleMath(dto, snapshots);
        assertClientSaleMath(dto, computed);

        const code = await this.allocateSaleCode(tx, orgId);

        const created = await tx.sale.create({
          data: {
            organizationId: orgId,
            companyId: this.context.getCurrent()?.companyId,
            code,
            date: new Date(dto.date),
            amount: computed.amount,
            amountUsd: computed.amountUsd,
            exchangeRate: dto.exchangeRate,
            paymentMethod: dto.paymentMethod,
            status: issueImmediately ? SaleStatus.ISSUED : SaleStatus.DRAFT,
            idCustomer: dto.idCustomer,
            totalTax: computed.totalTax,
            totalTaxUsd: computed.totalTaxUsd,
            registerSessionId: dto.registerSessionId,
            clientMutationId: dto.clientMutationId,
            withholdingPercentage: dto.withholdingPercentage,
            withholdingAmount: computed.withholdingAmount,
            withholdingAmountUsd: computed.withholdingAmountUsd,
            details: {
              create: computed.items.map((item) => ({
                organizationId: orgId,
                idProduct: item.productId,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                unitPriceUsd: item.unitPriceUsd,
                subtotal: item.subtotal,
                subtotalUsd: item.subtotalUsd,
                taxName: item.taxName,
                taxPercentage: item.taxPercentage,
                taxAmount: item.taxAmount,
                taxAmountUsd: item.taxAmountUsd,
                unitCostUsd: item.unitCostUsd,
                observation: item.observation,
              })),
            },
            payments: dto.payments?.length
              ? {
                  create: dto.payments.map((p) => ({
                    organizationId: orgId,
                    method: p.method,
                    amount: p.amount,
                    currency: p.currency,
                    reference: p.reference?.trim() || undefined,
                    meta: p.meta
                      ? (p.meta as Prisma.InputJsonValue)
                      : undefined,
                  })),
                }
              : undefined,
          },
          include: this.saleInclude,
        });

        const byProduct = new Map<string, number>();
        for (const item of dto.items) {
          const current = byProduct.get(item.productId) || 0;
          byProduct.set(item.productId, current + item.quantity);
        }
        for (const productId of [...byProduct.keys()].sort()) {
          await this.stocks.issue(tx, {
            organizationId: orgId,
            productId,
            quantity: byProduct.get(productId) ?? 0,
            referenceId: created.id,
            observation: `Venta ${code}`,
          });
        }

        this.assertCasheaPayments(dto);
        await this.createCasheaReceivable(tx, {
          organizationId: orgId,
          companyId:
            created.companyId ?? this.context.getCurrent()?.companyId ?? null,
          saleId: created.id,
          cashRegisterSessionId: dto.registerSessionId ?? null,
          exchangeRate: dto.exchangeRate,
          payments: dto.payments ?? [],
        });

        const unpaid = this.unpaidAmount(dto, computed.netDue);
        if (unpaid > 0.01) {
          if (!dto.idCustomer) {
            throw new AppException('SALE_004', HttpStatus.BAD_REQUEST);
          }
          const issueDate = new Date(dto.date);
          const dueDate = new Date(issueDate);
          dueDate.setDate(dueDate.getDate() + DEFAULT_DUE_DAYS);
          await tx.accountsReceivable.create({
            data: {
              organizationId: orgId,
              idSale: created.id,
              amount: unpaid,
              credit: 0,
              issueDate,
              dueDate,
              status: ArApStatus.Open,
            },
          });
        }

        return created;
      });

      if (!replayed) {
        await this.auditLog.log({
          organizationId: orgId,
          action: 'CREATE',
          entity: 'Sale',
          entityId: sale.id,
        });

        void this.dashboard.notifySaleCreated(orgId, sale);
      }

      return sale;
    } catch (error) {
      if (dto.clientMutationId && this.isUniqueViolation(error)) {
        const existing = await this.findSaleByClientMutationId(
          orgId,
          dto.clientMutationId,
        );
        if (existing) return existing;
      }
      throw error;
    }
  }

  async findAll(
    query: {
      page?: number;
      limit?: number;
      search?: string;
      from?: string;
      to?: string;
    } = {},
  ) {
    const orgId = this.context.getCurrent()?.organizationId;
    if (!orgId) throw new Error('No organization context');
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where: Prisma.SaleWhereInput = { ...this.saleScope(orgId) };
    const search = query.search?.trim();
    if (search) {
      const tokens = search.split(/\s+/).filter(Boolean);
      where.AND = tokens.map((token) => ({
        OR: [
          { code: { contains: token, mode: 'insensitive' } },
          {
            customer: {
              is: { firstName: { contains: token, mode: 'insensitive' } },
            },
          },
          {
            customer: {
              is: { lastName: { contains: token, mode: 'insensitive' } },
            },
          },
        ],
      }));
    }
    if (query.from || query.to) {
      where.date = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }
    const [data, total] = await Promise.all([
      this.prisma.sale.findMany({
        where,
        skip,
        take: limit,
        include: { details: true, customer: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.sale.count({ where }),
    ]);
    return { data, total, page, limit };
  }

  async findOne(id: string) {
    const orgId = this.context.getCurrent()?.organizationId;
    if (!orgId) throw new Error('No organization context');
    const sale = await this.prisma.sale.findFirst({
      where: { id, ...this.saleScope(orgId) },
      include: {
        details: true,
        customer: true,
      },
    });

    if (!sale) {
      throw new AppException('SALE_002', HttpStatus.NOT_FOUND);
    }

    return sale;
  }

  async update(id: string, dto: UpdateSaleDto) {
    const orgId = this.context.getCurrent()?.organizationId;
    if (!orgId) throw new Error('No organization context');

    const existing = await this.prisma.sale.findFirst({
      where: { id, ...this.saleScope(orgId) },
    });
    if (!existing) throw new AppException('SALE_002', HttpStatus.NOT_FOUND);
    if (
      existing.status &&
      !SALE_STATUS_META[existing.status as SaleStatus]?.isMutable
    ) {
      throw new AppException('SALE_001', HttpStatus.FORBIDDEN);
    }

    const sale = await this.prisma.sale.update({
      where: { id, ...this.saleScope(orgId) },
      data: {
        ...(dto.code !== undefined && { code: dto.code }),
        ...(dto.date !== undefined && { date: new Date(dto.date) }),
        ...(dto.paymentMethod !== undefined && {
          paymentMethod: dto.paymentMethod,
        }),
        ...(dto.idCustomer !== undefined && { idCustomer: dto.idCustomer }),
      },
      include: {
        details: true,
        customer: true,
      },
    });

    await this.auditLog.log({
      organizationId: orgId,
      action: 'UPDATE',
      entity: 'Sale',
      entityId: id,
    });
    return sale;
  }

  async issue(id: string) {
    const orgId = this.context.getCurrent()?.organizationId;
    if (!orgId) throw new Error('No organization context');

    const existing = await this.prisma.sale.findFirst({
      where: { id, ...this.saleScope(orgId) },
      include: { details: true },
    });
    if (!existing) throw new AppException('SALE_002', HttpStatus.NOT_FOUND);
    if ((existing.status ?? SaleStatus.DRAFT) !== SaleStatus.DRAFT) {
      throw new AppException('SALE_001', HttpStatus.FORBIDDEN);
    }
    if (!existing.details.some((item) => (item.quantity ?? 0) > 0)) {
      throw new AppException('SALE_003', HttpStatus.BAD_REQUEST);
    }

    const sale = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.sale.updateMany({
        where: {
          id,
          ...this.saleScope(orgId),
          OR: [{ status: SaleStatus.DRAFT }, { status: null }],
        },
        data: { status: SaleStatus.ISSUED },
      });
      if (updated.count !== 1) {
        throw new AppException('SALE_001', HttpStatus.FORBIDDEN);
      }
      return tx.sale.findFirst({
        where: { id, ...this.saleScope(orgId) },
        include: { details: true, customer: true },
      });
    });

    await this.auditLog.log({
      organizationId: orgId,
      action: 'ISSUE',
      entity: 'Sale',
      entityId: id,
    });
    return sale;
  }

  async annul(id: string, reason: string) {
    const orgId = this.context.getCurrent()?.organizationId;
    if (!orgId) throw new Error('No organization context');
    const trimmed = reason.trim();
    if (!trimmed) {
      throw new AppException('SALE_006', HttpStatus.BAD_REQUEST);
    }

    const existing = await this.prisma.sale.findFirst({
      where: { id, ...this.saleScope(orgId) },
      include: { details: true },
    });
    if (!existing) throw new AppException('SALE_002', HttpStatus.NOT_FOUND);
    if (existing.status !== SaleStatus.ISSUED) {
      throw new AppException('SALE_001', HttpStatus.FORBIDDEN);
    }

    const sale = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.sale.updateMany({
        where: { id, ...this.saleScope(orgId), status: SaleStatus.ISSUED },
        data: {
          status: SaleStatus.ANNULLED,
          annulledAt: new Date(),
          annulmentReason: trimmed,
        },
      });
      if (updated.count !== 1) {
        throw new AppException('SALE_001', HttpStatus.FORBIDDEN);
      }
      await this.stocks.restoreSale(tx, {
        organizationId: orgId,
        saleId: id,
        lines: existing.details.map((item) => ({
          productId: item.idProduct,
          quantity: item.quantity || 0,
        })),
        observation: 'Devolución por anulación',
      });
      await this.closeReceivables(tx, orgId, id);
      await this.closeCasheaReceivables(tx, orgId, id);
      return tx.sale.findFirst({
        where: { id, ...this.saleScope(orgId) },
        include: { details: true, customer: true },
      });
    });

    await this.auditLog.log({
      organizationId: orgId,
      action: 'ANNUL',
      entity: 'Sale',
      entityId: id,
      metadata: { reason: trimmed },
    });
    return sale;
  }

  async remove(id: string) {
    const orgId = this.context.getCurrent()?.organizationId;
    if (!orgId) throw new Error('No organization context');
    const sale = await this.findOne(id);
    if (
      sale.status &&
      !SALE_STATUS_META[sale.status as SaleStatus]?.isMutable
    ) {
      throw new AppException('SALE_001', HttpStatus.FORBIDDEN);
    }

    await this.prisma.$transaction(async (tx) => {
      await this.stocks.restoreSale(tx, {
        organizationId: orgId,
        saleId: id,
        lines: sale.details.map((item) => ({
          productId: item.idProduct,
          quantity: item.quantity || 0,
        })),
      });
      await this.closeReceivables(tx, orgId, id);
      await this.closeCasheaReceivables(tx, orgId, id);

      await tx.sale.delete({
        where: { id, ...this.saleScope(orgId) },
      });
    });

    await this.auditLog.log({
      organizationId: orgId,
      action: 'DELETE',
      entity: 'Sale',
      entityId: id,
    });
    return sale;
  }

  private appliesSaleWithholding(dto: CreateSaleDto): boolean {
    return (
      Number(dto.withholdingPercentage ?? 0) > 0 ||
      Number(dto.withholdingAmount ?? 0) > 0 ||
      Number(dto.withholdingAmountUsd ?? 0) > 0
    );
  }

  private async assertSaleWithholdingCustomer(
    orgId: string,
    dto: CreateSaleDto,
  ): Promise<void> {
    if (!this.appliesSaleWithholding(dto)) return;

    if (!dto.idCustomer) {
      throw new AppException('SALE_009', HttpStatus.BAD_REQUEST);
    }

    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.idCustomer, organizationId: orgId },
    });
    if (!customer || customer.isWithholdingAgent !== true) {
      throw new AppException('SALE_010', HttpStatus.BAD_REQUEST);
    }

    if (
      customer.withholdingPercentage != null &&
      Number(customer.withholdingPercentage) !==
        Number(dto.withholdingPercentage ?? 0)
    ) {
      throw new AppException('SALE_011', HttpStatus.BAD_REQUEST);
    }
  }

  private closeReceivables(
    tx: Prisma.TransactionClient,
    organizationId: string,
    saleId: string,
  ) {
    return tx.accountsReceivable.updateMany({
      where: { idSale: saleId, organizationId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  }

  private closeCasheaReceivables(
    tx: Prisma.TransactionClient,
    organizationId: string,
    saleId: string,
  ) {
    return tx.casheaReceivable.updateMany({
      where: {
        saleId,
        organizationId,
        status: { in: ['pending', 'settled'] },
      },
      data: { status: 'credit_note' },
    });
  }

  private assertCasheaPayments(dto: CreateSaleDto): void {
    for (const payment of dto.payments ?? []) {
      if (payment.method !== PaymentMethod.Cashea) continue;
      if (!payment.reference?.trim()) {
        throw new AppException('SALE_012', HttpStatus.BAD_REQUEST);
      }
    }
  }

  private async createCasheaReceivable(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      companyId: string | null;
      saleId: string;
      cashRegisterSessionId: string | null;
      exchangeRate: number;
      payments: CreateSaleDto['payments'];
    },
  ): Promise<void> {
    const casheaPayments = (input.payments ?? []).filter(
      (payment) =>
        payment.method === PaymentMethod.Cashea && Number(payment.amount) > 0,
    );
    if (casheaPayments.length === 0) return;

    const first = casheaPayments[0];
    const currency = first.currency === 'USD' ? 'USD' : 'VES';
    const financedAmount = casheaPayments.reduce((sum, payment) => {
      const amount = Number(payment.amount) || 0;
      if (payment.currency === currency) return sum + amount;
      if (currency === 'USD') {
        const rate = Number(input.exchangeRate) || 0;
        return rate > 0 ? sum + amount / rate : sum;
      }
      return sum + amount * (Number(input.exchangeRate) || 0);
    }, 0);
    const meta = first.meta ?? {};
    const orderCode = first.reference?.trim() ?? '';

    await tx.casheaReceivable.create({
      data: {
        organizationId: input.organizationId,
        companyId: input.companyId,
        saleId: input.saleId,
        cashRegisterSessionId: input.cashRegisterSessionId,
        orderCode,
        financedAmount,
        currency,
        casheaLevel: meta.casheaLevel ?? null,
        downPaymentPercent: meta.downPaymentPercent ?? null,
        casheaLine: meta.casheaLine ?? 'principal',
        status: 'pending',
      },
    });
  }
}
