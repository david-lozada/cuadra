import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import {
  BILLING_INTERVAL,
  canonicalPlanName,
  type BillingInterval,
} from '../../common/plans/plan-catalog';
import {
  DISCOUNT_DURATION,
  DISCOUNT_INVALID_MESSAGE,
  DISCOUNT_REDEMPTION_STATUS,
  DISCOUNT_TYPE,
  normalizeDiscountCode,
  type DiscountDuration,
  type DiscountType,
} from './discount-code.constants';
import { CreateDiscountCodeDto } from '../admin/dto/create-discount-code.dto';
import { UpdateDiscountCodeDto } from '../admin/dto/update-discount-code.dto';

type Tx = Prisma.TransactionClient;

export type DiscountQuote = {
  code: string;
  type: DiscountType;
  value: number;
  originalAmountCents: number;
  discountAmountCents: number;
  finalAmountCents: number;
  isCourtesy: boolean;
  duration: DiscountDuration;
  durationCycles: number | null;
  cycleNumber: number;
  consumesQuota: boolean;
  discountCodeId: string;
};

type DiscountCodeRecord = {
  id: string;
  code: string;
  type: string;
  value: number;
  applicableIntervals: string[];
  duration: string;
  durationCycles: number | null;
  maxRedemptions: number | null;
  maxPerOrg: number;
  reservedCount: number;
  redeemedCount: number;
  startsAt: Date | null;
  expiresAt: Date | null;
  isActive: boolean;
  plans: Array<{ planId: string; plan: { id: string; name: string } }>;
};

const CODE_INCLUDE = {
  plans: {
    include: { plan: { select: { id: true, name: true } } },
  },
} as const;

@Injectable()
export class DiscountCodeService {
  constructor(private readonly prisma: PrismaService) {}

  calculateDiscount(
    type: string,
    value: number,
    originalAmountCents: number,
  ): {
    discountAmountCents: number;
    finalAmountCents: number;
    isCourtesy: boolean;
  } {
    const original = Math.max(0, Math.round(originalAmountCents));
    let discount = 0;
    if (type === DISCOUNT_TYPE.PERCENTAGE) {
      const pct = Math.min(100, Math.max(0, Math.round(value)));
      discount = Math.round((original * pct) / 100);
    } else if (type === DISCOUNT_TYPE.FIXED_USD) {
      discount = Math.max(0, Math.round(value));
    }
    discount = Math.min(discount, original);
    const finalAmountCents = Math.max(0, original - discount);
    return {
      discountAmountCents: original - finalAmountCents,
      finalAmountCents,
      isCourtesy: finalAmountCents === 0,
    };
  }

  async validateForTenant(params: {
    organizationId: string;
    code: string;
    planId: string;
    billingInterval?: string;
    originalAmountCents: number;
    planName: string;
  }): Promise<DiscountQuote> {
    const quote = await this.resolveQuote(this.prisma, params, {
      genericInvalid: true,
    });
    if (!quote) {
      throw new BadRequestException(DISCOUNT_INVALID_MESSAGE);
    }
    return quote;
  }

  async findActiveRenewalQuote(params: {
    organizationId: string;
    planId: string;
    billingInterval?: string;
    originalAmountCents: number;
    planName: string;
  }): Promise<DiscountQuote | null> {
    const applied = await this.prisma.discountRedemption.findFirst({
      where: {
        organizationId: params.organizationId,
        status: DISCOUNT_REDEMPTION_STATUS.APPLIED,
        discountCode: {
          duration: {
            in: [DISCOUNT_DURATION.REPEATING, DISCOUNT_DURATION.FOREVER],
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      include: { discountCode: { include: CODE_INCLUDE } },
    });
    if (!applied) return null;

    try {
      return await this.resolveQuote(
        this.prisma,
        {
          ...params,
          code: applied.discountCode.code,
        },
        { genericInvalid: false, allowRenewal: true },
      );
    } catch {
      return null;
    }
  }

  async resolveForPayment(
    tx: Tx,
    params: {
      organizationId: string;
      code?: string | null;
      planId: string;
      billingInterval?: string;
      originalAmountCents: number;
      planName: string;
    },
  ): Promise<DiscountQuote | null> {
    const typed = params.code?.trim();
    if (typed) {
      const quote = await this.resolveQuote(
        tx,
        { ...params, code: typed },
        { genericInvalid: true, allowRenewal: true },
      );
      if (!quote) throw new BadRequestException(DISCOUNT_INVALID_MESSAGE);
      return quote;
    }

    const applied = await tx.discountRedemption.findFirst({
      where: {
        organizationId: params.organizationId,
        status: DISCOUNT_REDEMPTION_STATUS.APPLIED,
        discountCode: {
          duration: {
            in: [DISCOUNT_DURATION.REPEATING, DISCOUNT_DURATION.FOREVER],
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      include: { discountCode: { include: CODE_INCLUDE } },
    });
    if (!applied) return null;

    try {
      return await this.resolveQuote(
        tx,
        { ...params, code: applied.discountCode.code },
        { genericInvalid: false, allowRenewal: true },
      );
    } catch {
      return null;
    }
  }

  async reserveAndAttach(
    tx: Tx,
    params: {
      quote: DiscountQuote;
      organizationId: string;
      paymentId: string;
    },
  ): Promise<void> {
    if (params.quote.consumesQuota) {
      const reserved = await this.reserveQuota(tx, params.quote.discountCodeId);
      if (!reserved) {
        throw new ConflictException('DISCOUNT.MAX_REDEMPTIONS');
      }
    }

    await tx.discountRedemption.create({
      data: {
        discountCodeId: params.quote.discountCodeId,
        organizationId: params.organizationId,
        paymentId: params.paymentId,
        status: DISCOUNT_REDEMPTION_STATUS.RESERVED,
        cycleNumber: params.quote.cycleNumber,
        originalAmountCents: params.quote.originalAmountCents,
        discountAmountCents: params.quote.discountAmountCents,
        finalAmountCents: params.quote.finalAmountCents,
      },
    });
  }

  async applyOnApprove(tx: Tx, paymentId: string): Promise<void> {
    const redemption = await tx.discountRedemption.findUnique({
      where: { paymentId },
    });
    if (
      !redemption ||
      redemption.status !== DISCOUNT_REDEMPTION_STATUS.RESERVED
    ) {
      return;
    }

    await tx.discountRedemption.update({
      where: { id: redemption.id },
      data: { status: DISCOUNT_REDEMPTION_STATUS.APPLIED },
    });

    if (redemption.cycleNumber === 1) {
      await tx.$executeRaw`
        UPDATE discount_codes
        SET
          reserved_count = GREATEST(reserved_count - 1, 0),
          redeemed_count = redeemed_count + 1,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = CAST(${redemption.discountCodeId} AS uuid)
      `;
    }
  }

  async releaseOnReject(tx: Tx, paymentId: string): Promise<void> {
    const redemption = await tx.discountRedemption.findUnique({
      where: { paymentId },
    });
    if (
      !redemption ||
      redemption.status !== DISCOUNT_REDEMPTION_STATUS.RESERVED
    ) {
      return;
    }

    await tx.discountRedemption.update({
      where: { id: redemption.id },
      data: { status: DISCOUNT_REDEMPTION_STATUS.RELEASED },
    });

    if (redemption.cycleNumber === 1) {
      await tx.$executeRaw`
        UPDATE discount_codes
        SET
          reserved_count = GREATEST(reserved_count - 1, 0),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = CAST(${redemption.discountCodeId} AS uuid)
      `;
    }
  }

  async listAdmin(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [rows, total] = await Promise.all([
      this.prisma.discountCode.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          plans: {
            include: {
              plan: { select: { id: true, name: true, label: true } },
            },
          },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          _count: { select: { redemptions: true } },
        },
      }),
      this.prisma.discountCode.count(),
    ]);
    return {
      data: rows.map((row) => this.toAdminDto(row)),
      total,
      page,
      limit,
    };
  }

  async findOneAdmin(id: string) {
    const row = await this.prisma.discountCode.findUnique({
      where: { id },
      include: {
        plans: {
          include: { plan: { select: { id: true, name: true, label: true } } },
        },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { redemptions: true } },
      },
    });
    if (!row) throw new NotFoundException('DISCOUNT.NOT_FOUND');
    return this.toAdminDto(row);
  }

  async listRedemptions(id: string, page = 1, limit = 20) {
    await this.findOneAdmin(id);
    const skip = (page - 1) * limit;
    const where = { discountCodeId: id };
    const [data, total] = await Promise.all([
      this.prisma.discountRedemption.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          organization: { select: { id: true, name: true, slug: true } },
          payment: {
            select: {
              id: true,
              status: true,
              method: true,
              amountUsd: true,
              billingInterval: true,
              createdAt: true,
            },
          },
        },
      }),
      this.prisma.discountRedemption.count({ where }),
    ]);
    return { data, total, page, limit };
  }

  async create(dto: CreateDiscountCodeDto, createdById: string) {
    const code = normalizeDiscountCode(dto.code);
    this.assertCreateDto(dto);
    await this.assertPlansExist(dto.planIds);

    const existing = await this.prisma.discountCode.findUnique({
      where: { code },
      select: { id: true },
    });
    if (existing) throw new ConflictException('DISCOUNT.CODE_EXISTS');

    const created = await this.prisma.discountCode.create({
      data: {
        code,
        type: dto.type,
        value: dto.value,
        applicableIntervals: dto.applicableIntervals ?? [],
        duration: dto.duration ?? DISCOUNT_DURATION.ONCE,
        durationCycles:
          (dto.duration ?? DISCOUNT_DURATION.ONCE) ===
          DISCOUNT_DURATION.REPEATING
            ? (dto.durationCycles ?? null)
            : null,
        maxRedemptions: dto.maxRedemptions ?? null,
        maxPerOrg: dto.maxPerOrg ?? 1,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        isActive: dto.isActive ?? true,
        note: dto.note?.trim() || null,
        createdById,
        plans: dto.planIds?.length
          ? { create: dto.planIds.map((planId) => ({ planId })) }
          : undefined,
      },
      include: {
        plans: {
          include: { plan: { select: { id: true, name: true, label: true } } },
        },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { redemptions: true } },
      },
    });
    return this.toAdminDto(created);
  }

  async update(id: string, dto: UpdateDiscountCodeDto) {
    const current = await this.prisma.discountCode.findUnique({
      where: { id },
      include: { plans: true },
    });
    if (!current) throw new NotFoundException('DISCOUNT.NOT_FOUND');

    const nextDuration = (dto.duration ?? current.duration) as DiscountDuration;
    const nextCycles =
      dto.durationCycles !== undefined
        ? dto.durationCycles
        : current.durationCycles;
    this.assertDuration(nextDuration, nextCycles);
    if (dto.type || dto.value != null) {
      this.assertValue(
        (dto.type ?? current.type) as DiscountType,
        dto.value ?? current.value,
      );
    }
    if (dto.planIds) await this.assertPlansExist(dto.planIds);

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.planIds) {
        await tx.discountCodePlan.deleteMany({ where: { discountCodeId: id } });
        if (dto.planIds.length > 0) {
          await tx.discountCodePlan.createMany({
            data: dto.planIds.map((planId) => ({
              discountCodeId: id,
              planId,
            })),
          });
        }
      }

      return tx.discountCode.update({
        where: { id },
        data: {
          type: dto.type ?? undefined,
          value: dto.value ?? undefined,
          applicableIntervals: dto.applicableIntervals ?? undefined,
          duration: dto.duration ?? undefined,
          durationCycles:
            nextDuration === DISCOUNT_DURATION.REPEATING ? nextCycles : null,
          maxRedemptions:
            dto.maxRedemptions === undefined ? undefined : dto.maxRedemptions,
          maxPerOrg: dto.maxPerOrg ?? undefined,
          startsAt:
            dto.startsAt === undefined
              ? undefined
              : dto.startsAt
                ? new Date(dto.startsAt)
                : null,
          expiresAt:
            dto.expiresAt === undefined
              ? undefined
              : dto.expiresAt
                ? new Date(dto.expiresAt)
                : null,
          isActive: dto.isActive ?? undefined,
          note: dto.note === undefined ? undefined : dto.note?.trim() || null,
        },
        include: {
          plans: {
            include: {
              plan: { select: { id: true, name: true, label: true } },
            },
          },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          _count: { select: { redemptions: true } },
        },
      });
    });

    return this.toAdminDto(updated);
  }

  private async resolveQuote(
    db: PrismaService | Tx,
    params: {
      organizationId: string;
      code: string;
      planId: string;
      billingInterval?: string;
      originalAmountCents: number;
      planName: string;
    },
    options: { genericInvalid: boolean; allowRenewal?: boolean },
  ): Promise<DiscountQuote | null> {
    const normalized = normalizeDiscountCode(params.code);
    if (!normalized) {
      if (options.genericInvalid) return null;
      throw new BadRequestException(DISCOUNT_INVALID_MESSAGE);
    }

    const record = (await db.discountCode.findUnique({
      where: { code: normalized },
      include: CODE_INCLUDE,
    })) as DiscountCodeRecord | null;

    if (!record || !record.isActive) {
      if (options.genericInvalid) return null;
      throw new BadRequestException(DISCOUNT_INVALID_MESSAGE);
    }

    const now = new Date();
    if (record.startsAt && record.startsAt > now) {
      throw new BadRequestException('DISCOUNT.NOT_STARTED');
    }
    if (record.expiresAt && record.expiresAt <= now) {
      throw new BadRequestException('DISCOUNT.EXPIRED');
    }

    const interval = (params.billingInterval ??
      BILLING_INTERVAL.MONTHLY) as BillingInterval;
    if (
      record.applicableIntervals.length > 0 &&
      !record.applicableIntervals.includes(interval)
    ) {
      throw new BadRequestException('DISCOUNT.INTERVAL_NOT_APPLICABLE');
    }

    if (!this.matchesPlan(record, params.planId, params.planName)) {
      throw new BadRequestException('DISCOUNT.PLAN_NOT_APPLICABLE');
    }

    const appliedCount = await db.discountRedemption.count({
      where: {
        discountCodeId: record.id,
        organizationId: params.organizationId,
        status: DISCOUNT_REDEMPTION_STATUS.APPLIED,
      },
    });
    const reservedCount = await db.discountRedemption.count({
      where: {
        discountCodeId: record.id,
        organizationId: params.organizationId,
        status: DISCOUNT_REDEMPTION_STATUS.RESERVED,
      },
    });
    if (reservedCount > 0) {
      throw new BadRequestException('DISCOUNT.ALREADY_RESERVED');
    }

    const duration = record.duration as DiscountDuration;
    const isRenewal =
      Boolean(options.allowRenewal) &&
      appliedCount > 0 &&
      (duration === DISCOUNT_DURATION.REPEATING ||
        duration === DISCOUNT_DURATION.FOREVER);

    if (!isRenewal) {
      const orgUses = appliedCount + reservedCount;
      if (orgUses >= record.maxPerOrg) {
        throw new BadRequestException('DISCOUNT.MAX_PER_ORG');
      }
      if (
        record.maxRedemptions != null &&
        record.reservedCount + record.redeemedCount >= record.maxRedemptions
      ) {
        throw new BadRequestException('DISCOUNT.MAX_REDEMPTIONS');
      }
    } else if (duration === DISCOUNT_DURATION.REPEATING) {
      const cycles = record.durationCycles ?? 0;
      if (appliedCount >= cycles) {
        throw new BadRequestException('DISCOUNT.DURATION_EXHAUSTED');
      }
    }

    const amounts = this.calculateDiscount(
      record.type,
      record.value,
      params.originalAmountCents,
    );

    return {
      code: record.code,
      type: record.type as DiscountType,
      value: record.value,
      originalAmountCents: params.originalAmountCents,
      discountAmountCents: amounts.discountAmountCents,
      finalAmountCents: amounts.finalAmountCents,
      isCourtesy: amounts.isCourtesy,
      duration,
      durationCycles: record.durationCycles,
      cycleNumber: isRenewal ? appliedCount + 1 : 1,
      consumesQuota: !isRenewal,
      discountCodeId: record.id,
    };
  }

  private matchesPlan(
    record: DiscountCodeRecord,
    planId: string,
    planName: string,
  ): boolean {
    if (record.plans.length === 0) return true;
    const targetCanonical = canonicalPlanName(planName);
    return record.plans.some((entry) => {
      if (entry.planId === planId) return true;
      const restricted = canonicalPlanName(entry.plan.name);
      return Boolean(
        targetCanonical && restricted && targetCanonical === restricted,
      );
    });
  }

  private async reserveQuota(tx: Tx, discountCodeId: string): Promise<boolean> {
    const updated = await tx.$executeRaw`
      UPDATE discount_codes
      SET
        reserved_count = reserved_count + 1,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = CAST(${discountCodeId} AS uuid)
        AND (
          max_redemptions IS NULL
          OR reserved_count + redeemed_count < max_redemptions
        )
    `;
    return Number(updated) > 0;
  }

  private assertCreateDto(dto: CreateDiscountCodeDto) {
    this.assertValue(dto.type, dto.value);
    this.assertDuration(
      dto.duration ?? DISCOUNT_DURATION.ONCE,
      dto.durationCycles ?? null,
    );
    if (dto.maxPerOrg != null && dto.maxPerOrg < 1) {
      throw new BadRequestException('DISCOUNT.INVALID_MAX_PER_ORG');
    }
    if (dto.maxRedemptions != null && dto.maxRedemptions < 1) {
      throw new BadRequestException('DISCOUNT.INVALID_MAX_REDEMPTIONS');
    }
  }

  private assertValue(type: DiscountType | string, value: number) {
    if (type === DISCOUNT_TYPE.PERCENTAGE) {
      if (!Number.isInteger(value) || value < 1 || value > 100) {
        throw new BadRequestException('DISCOUNT.INVALID_VALUE');
      }
      return;
    }
    if (type === DISCOUNT_TYPE.FIXED_USD) {
      if (!Number.isInteger(value) || value < 1) {
        throw new BadRequestException('DISCOUNT.INVALID_VALUE');
      }
      return;
    }
    throw new BadRequestException('DISCOUNT.INVALID_TYPE');
  }

  private assertDuration(
    duration: DiscountDuration | string,
    durationCycles: number | null,
  ) {
    if (
      duration !== DISCOUNT_DURATION.ONCE &&
      duration !== DISCOUNT_DURATION.REPEATING &&
      duration !== DISCOUNT_DURATION.FOREVER
    ) {
      throw new BadRequestException('DISCOUNT.INVALID_DURATION');
    }
    if (duration === DISCOUNT_DURATION.REPEATING) {
      if (
        durationCycles == null ||
        !Number.isInteger(durationCycles) ||
        durationCycles < 1
      ) {
        throw new BadRequestException('DISCOUNT.DURATION_CYCLES_REQUIRED');
      }
    }
  }

  private async assertPlansExist(planIds?: string[]) {
    if (!planIds?.length) return;
    const plans = await this.prisma.plan.findMany({
      where: { id: { in: planIds }, deletedAt: null },
      select: { id: true },
    });
    if (plans.length !== new Set(planIds).size) {
      throw new BadRequestException('DISCOUNT.PLAN_NOT_FOUND');
    }
  }

  private toAdminDto(row: {
    id: string;
    code: string;
    type: string;
    value: number;
    applicableIntervals: string[];
    duration: string;
    durationCycles: number | null;
    maxRedemptions: number | null;
    maxPerOrg: number;
    reservedCount: number;
    redeemedCount: number;
    startsAt: Date | null;
    expiresAt: Date | null;
    isActive: boolean;
    note: string | null;
    createdAt: Date;
    updatedAt: Date;
    plans: Array<{
      planId: string;
      plan: { id: string; name: string; label: string };
    }>;
    createdBy: { id: string; firstName: string; lastName: string };
    _count: { redemptions: number };
  }) {
    return {
      id: row.id,
      code: row.code,
      type: row.type,
      value: row.value,
      applicableIntervals: row.applicableIntervals,
      duration: row.duration,
      durationCycles: row.durationCycles,
      maxRedemptions: row.maxRedemptions,
      maxPerOrg: row.maxPerOrg,
      reservedCount: row.reservedCount,
      redeemedCount: row.redeemedCount,
      startsAt: row.startsAt,
      expiresAt: row.expiresAt,
      isActive: row.isActive,
      note: row.note,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      planIds: row.plans.map((entry) => entry.planId),
      plans: row.plans.map((entry) => entry.plan),
      createdBy: row.createdBy,
      redemptionCount: row._count.redemptions,
    };
  }
}
