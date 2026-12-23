import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../tenant/context.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { AppException } from '../../common/errors';
import type { CasheaReceivableQueryDto } from './dto/cashea-receivable-query.dto';
import type { SettleCasheaReceivableDto } from './dto/settle-cashea-receivable.dto';

@Injectable()
export class CasheaReceivablesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: ContextService,
    private readonly auditLog: AuditLogService,
  ) {}

  private scope(): { organizationId: string; companyId?: string } {
    const ctx = this.context.getCurrent();
    const organizationId = ctx?.organizationId;
    if (!organizationId) throw new Error('No organization context');
    return {
      organizationId,
      ...(ctx?.companyId ? { companyId: ctx.companyId } : {}),
    };
  }

  private mapRow(row: {
    id: string;
    saleId: string;
    cashRegisterSessionId: string | null;
    orderCode: string;
    financedAmount: Prisma.Decimal;
    currency: string;
    casheaLevel: number | null;
    downPaymentPercent: Prisma.Decimal | null;
    casheaLine: string;
    commissionPercent: Prisma.Decimal | null;
    expectedNet: Prisma.Decimal | null;
    status: string;
    settledAt: Date | null;
    settledNetAmount: Prisma.Decimal | null;
    commissionAmount: Prisma.Decimal | null;
    notes: string | null;
    createdAt: Date;
    updatedAt: Date;
    sale: { id: string; code: string | null } | null;
  }) {
    return {
      id: row.id,
      saleId: row.saleId,
      saleCode: row.sale?.code ?? null,
      cashRegisterSessionId: row.cashRegisterSessionId,
      orderCode: row.orderCode,
      financedAmount: Number(row.financedAmount),
      currency: row.currency,
      casheaLevel: row.casheaLevel,
      downPaymentPercent:
        row.downPaymentPercent == null ? null : Number(row.downPaymentPercent),
      casheaLine: row.casheaLine,
      commissionPercent:
        row.commissionPercent == null ? null : Number(row.commissionPercent),
      expectedNet: row.expectedNet == null ? null : Number(row.expectedNet),
      status: row.status,
      settledAt: row.settledAt?.toISOString() ?? null,
      settledNetAmount:
        row.settledNetAmount == null ? null : Number(row.settledNetAmount),
      commissionAmount:
        row.commissionAmount == null ? null : Number(row.commissionAmount),
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async findAll(query: CasheaReceivableQueryDto) {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, 100);
    const where: Prisma.CasheaReceivableWhereInput = { ...this.scope() };
    if (query.status && query.status !== 'all') {
      where.status = query.status;
    }
    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }
    const search = query.search?.trim();
    if (search) {
      where.OR = [
        { orderCode: { contains: search, mode: 'insensitive' } },
        { sale: { is: { code: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    const [total, rows] = await Promise.all([
      this.prisma.casheaReceivable.count({ where }),
      this.prisma.casheaReceivable.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { sale: { select: { id: true, code: true } } },
      }),
    ]);

    return {
      data: rows.map((row) => this.mapRow(row)),
      total,
      page,
      limit,
    };
  }

  async settle(id: string, dto: SettleCasheaReceivableDto) {
    const scope = this.scope();
    const existing = await this.prisma.casheaReceivable.findFirst({
      where: { id, ...scope },
      include: { sale: { select: { id: true, code: true } } },
    });
    if (!existing) {
      throw new AppException('CASHEA_001', HttpStatus.NOT_FOUND);
    }
    if (existing.status !== 'pending') {
      throw new AppException('CASHEA_002', HttpStatus.CONFLICT);
    }

    const updated = await this.prisma.casheaReceivable.update({
      where: { id },
      data: {
        status: 'settled',
        settledAt: new Date(),
        settledNetAmount: dto.settledNetAmount,
        commissionAmount: dto.commissionAmount ?? null,
        notes: dto.notes?.trim() || null,
      },
      include: { sale: { select: { id: true, code: true } } },
    });

    await this.auditLog.log({
      organizationId: scope.organizationId,
      action: 'SETTLE',
      entity: 'CasheaReceivable',
      entityId: id,
      metadata: {
        settledNetAmount: dto.settledNetAmount,
        commissionAmount: dto.commissionAmount ?? null,
      },
    });

    return { data: this.mapRow(updated) };
  }
}
