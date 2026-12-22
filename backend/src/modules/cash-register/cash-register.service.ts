import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../tenant/context.service';
import { CreateCashRegisterDto } from './dto/create-cash-register.dto';
import { UpdateCashRegisterDto } from './dto/update-cash-register.dto';
import { OpenRegisterDto } from './dto/open-register.dto';
import { CloseRegisterDto } from './dto/close-register.dto';
import { SaleStatus } from '../../common/types/statuses';
import { PaymentMethod } from '../../common/types/payment-method';

const CASH_SALE_STATUSES = new Set<string>([SaleStatus.ISSUED]);

export function expectedCashFromSession(session: {
  initialCash: unknown;
  initialCashUsd: unknown;
  sales: Array<{
    status?: string | null;
    exchangeRate?: unknown;
    payments: Array<{ method: number; amount: unknown; currency: string }>;
  }>;
}): { expectedCash: number; expectedCashUsd: number } {
  let cashVes = 0;
  let cashUsd = 0;
  for (const sale of session.sales) {
    if (!sale.status || !CASH_SALE_STATUSES.has(sale.status)) continue;
    const rate = Number(sale.exchangeRate) || 0;
    for (const payment of sale.payments) {
      if (payment.method !== PaymentMethod.Cash) continue;
      const amount = Number(payment.amount) || 0;
      if (payment.currency === 'USD') {
        cashUsd += amount;
        cashVes += amount * rate;
      } else {
        cashVes += amount;
      }
    }
  }
  return {
    expectedCash: Number(session.initialCash) + cashVes,
    expectedCashUsd: Number(session.initialCashUsd) + cashUsd,
  };
}

@Injectable()
export class CashRegisterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: ContextService,
  ) {}

  private get orgId(): string {
    const ctx = this.context.getCurrent();
    const id = ctx?.organizationId;
    if (!id) throw new Error('No organization context');
    return id;
  }

  private scope(): { organizationId: string; companyId?: string } {
    const companyId = this.context.getCurrent()?.companyId;
    return {
      organizationId: this.orgId,
      ...(companyId ? { companyId } : {}),
    };
  }

  async create(dto: CreateCashRegisterDto) {
    const cashRegister = await this.prisma.cashRegister.create({
      data: {
        ...dto,
        organizationId: this.orgId,
        companyId: this.context.getCurrent()?.companyId,
      },
    });
    return { data: cashRegister, message: 'CASH_REGISTER.CREATED' };
  }

  async findAll() {
    const data = await this.prisma.cashRegister.findMany({
      where: { ...this.scope() },
      orderBy: { name: 'asc' },
    });
    return { data };
  }

  async findOne(id: string) {
    const cashRegister = await this.prisma.cashRegister.findFirst({
      where: { id, ...this.scope() },
    });
    if (!cashRegister) throw new NotFoundException('CASH_REGISTER.NOT_FOUND');
    return cashRegister;
  }

  async update(id: string, dto: UpdateCashRegisterDto) {
    await this.findOne(id);
    const cashRegister = await this.prisma.cashRegister.update({
      where: { id },
      data: dto,
    });
    return { data: cashRegister, message: 'CASH_REGISTER.UPDATED' };
  }

  async remove(id: string) {
    await this.findOne(id);
    const cashRegister = await this.prisma.cashRegister.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { data: cashRegister, message: 'CASH_REGISTER.DELETED' };
  }

  async open(cashRegisterId: string, dto: OpenRegisterDto, userId: string) {
    const cashRegister = await this.findOne(cashRegisterId);
    if (!cashRegister.isActive)
      throw new BadRequestException('CASH_REGISTER.INACTIVE');

    const activeSession = await this.prisma.registerSession.findFirst({
      where: { userId, status: 'abierta', ...this.scope() },
    });
    if (activeSession)
      throw new BadRequestException('CASH_REGISTER.ALREADY_OPEN');

    const session = await this.prisma.registerSession.create({
      data: {
        cashRegisterId,
        userId,
        organizationId: this.orgId,
        companyId:
          cashRegister.companyId ?? this.context.getCurrent()?.companyId,
        initialCash: dto.initialCash,
        initialCashUsd: dto.initialCashUsd ?? 0,
      },
    });
    return { data: session };
  }

  async close(sessionId: string, dto: CloseRegisterDto, userId: string) {
    const orgId = this.orgId;
    const companyId = this.context.getCurrent()?.companyId;
    return this.prisma.$transaction(async (tx) => {
      const locked = companyId
        ? await tx.$queryRaw<
            Array<{
              id: string;
              organization_id: string;
              status: string;
              initial_cash: unknown;
              initial_cash_usd: unknown;
            }>
          >`
            SELECT id, organization_id, status, initial_cash, initial_cash_usd
            FROM caja_aperturas
            WHERE id = ${sessionId}::uuid
              AND organization_id = ${orgId}::uuid
              AND company_id = ${companyId}::uuid
            FOR UPDATE
          `
        : await tx.$queryRaw<
            Array<{
              id: string;
              organization_id: string;
              status: string;
              initial_cash: unknown;
              initial_cash_usd: unknown;
            }>
          >`
            SELECT id, organization_id, status, initial_cash, initial_cash_usd
            FROM caja_aperturas
            WHERE id = ${sessionId}::uuid
              AND organization_id = ${orgId}::uuid
            FOR UPDATE
          `;
      const lockedSession = locked[0];
      if (!lockedSession) {
        throw new NotFoundException('CASH_REGISTER.SESSION_NOT_FOUND');
      }
      if (lockedSession.status !== 'abierta') {
        throw new BadRequestException('CASH_REGISTER.ALREADY_CLOSED');
      }

      const session = await tx.registerSession.findFirst({
        where: { id: sessionId, ...this.scope() },
        include: {
          sales: {
            include: { payments: true },
          },
        },
      });
      if (!session) {
        throw new NotFoundException('CASH_REGISTER.SESSION_NOT_FOUND');
      }
      if (session.status !== 'abierta') {
        throw new BadRequestException('CASH_REGISTER.ALREADY_CLOSED');
      }

      const { expectedCash, expectedCashUsd } =
        expectedCashFromSession(session);
      const countedCash = dto.countedCash;
      const difference = countedCash - expectedCash;
      const countedCashUsd = dto.countedCashUsd;
      const differenceUsd =
        countedCashUsd == null ? undefined : countedCashUsd - expectedCashUsd;

      const updated = await tx.registerSession.update({
        where: { id: sessionId },
        data: {
          status: 'cerrada',
          closedAt: new Date(),
          notes: dto.notes,
        },
      });
      const settlement = await tx.registerSettlement.create({
        data: {
          sessionId,
          organizationId: orgId,
          expectedCash,
          countedCash,
          difference,
          closedById: userId,
          notes: dto.notes,
        },
      });

      return {
        data: {
          session: updated,
          settlement: {
            ...settlement,
            expectedCashUsd,
            countedCashUsd: countedCashUsd ?? null,
            differenceUsd: differenceUsd ?? null,
          },
        },
      };
    });
  }

  async findSessions(status?: string) {
    const where: Record<string, unknown> = { ...this.scope() };
    if (status) where.status = status;
    const data = await this.prisma.registerSession.findMany({
      where,
      include: { cashRegister: true },
      orderBy: { openedAt: 'desc' },
    });
    return { data };
  }

  async findMyActiveSession(userId: string) {
    const session = await this.prisma.registerSession.findFirst({
      where: { userId, status: 'abierta', ...this.scope() },
      include: { cashRegister: true },
    });
    return { data: session ?? null };
  }
}
