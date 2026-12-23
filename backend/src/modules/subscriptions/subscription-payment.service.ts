import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { OrgPlanCache } from '../../shared/cache/org-plan-cache.service';
import { EmailService } from '../../shared/mail/email.service';
import { ContextService } from '../tenant/context.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { UploadsStorageService } from '../uploads/uploads-storage.service';
import {
  CreateSubscriptionPaymentDto,
  ReviewSubscriptionPaymentDto,
} from './subscription-payment.dto';
import { AdminSubscriptionPaymentsQueryDto } from './dto/admin-subscription-payments-query.dto';
import { SUBSCRIPTION_STATUS, paidPeriodDays, addDays } from './constants';
import {
  BILLING_INTERVAL,
  LEGACY_PLAN_ALIASES,
  canonicalPlanName,
  planAmountCents,
  type BillingInterval,
} from '../../common/plans/plan-catalog';
import { dayRange, localYmd } from '../dashboard/dashboard-day.util';
import type { Prisma } from '@prisma/client';

const SAFE_FILENAME = /^[A-Za-z0-9._-]+$/;

function isValidYmd(ymd: string): boolean {
  const date = new Date(`${ymd}T12:00:00-04:00`);
  if (Number.isNaN(date.getTime())) return false;
  return localYmd(date) === ymd;
}

function planNamesForSlug(slug: string): string[] {
  const canonical = canonicalPlanName(slug);
  if (!canonical) return [slug];
  const aliases = Object.entries(LEGACY_PLAN_ALIASES)
    .filter(([, value]) => value === canonical)
    .map(([alias]) => alias);
  return [...new Set([canonical, slug, ...aliases])];
}

export function extractProofFilename(
  path: string | null | undefined,
): string | null {
  if (!path) return null;
  try {
    const pathname = /^https?:\/\//i.test(path) ? new URL(path).pathname : path;
    const segment = pathname.split('/').filter(Boolean).pop() ?? '';
    return SAFE_FILENAME.test(segment) ? segment : null;
  } catch {
    return null;
  }
}

@Injectable()
export class SubscriptionPaymentService {
  private readonly logger = new Logger(SubscriptionPaymentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly context: ContextService,
    private readonly orgPlanCache: OrgPlanCache,
    private readonly auditLog: AuditLogService,
    private readonly mail: EmailService,
    private readonly uploads: UploadsStorageService,
  ) {}

  private getOrgId(): string {
    const ctx = this.context.getCurrent();
    if (!ctx?.organizationId) throw new ForbiddenException();
    return ctx.organizationId;
  }

  async getSystemConfig() {
    return {
      pagoMovil: {
        phoneNumber: process.env.PAGO_MOVIL_PHONE ?? null,
        bankId: process.env.PAGO_MOVIL_BANK ?? null,
        idNumber: process.env.PAGO_MOVIL_ID_NUMBER ?? null,
      },
    };
  }

  async getActivePlans() {
    const plans = await this.prisma.plan.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: { amount: 'asc' },
      select: {
        id: true,
        name: true,
        label: true,
        amount: true,
        annualAmount: true,
        currency: true,
        interval: true,
        maxUsers: true,
        features: true,
        isActive: true,
      },
    });
    return { data: plans };
  }

  async findAll(status?: string) {
    const organizationId = this.getOrgId();
    const where: Record<string, unknown> = { organizationId };
    if (status) where.status = status;

    return this.prisma.subscriptionPayment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        plan: {
          select: {
            id: true,
            name: true,
            label: true,
            amount: true,
            annualAmount: true,
          },
        },
        reviewer: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async findAllAdmin(filters: AdminSubscriptionPaymentsQueryDto = {}) {
    const where = this.buildAdminWhere(filters);
    const include = this.adminInclude();
    const orderBy = { createdAt: 'desc' as const };

    if (filters.page != null || filters.limit != null) {
      const page = filters.page ?? 1;
      const limit = filters.limit ?? 20;
      const [data, total] = await Promise.all([
        this.prisma.subscriptionPayment.findMany({
          where,
          orderBy,
          include,
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.subscriptionPayment.count({ where }),
      ]);
      return { data, total, page, limit };
    }

    return this.prisma.subscriptionPayment.findMany({
      where,
      orderBy,
      include,
    });
  }

  private adminInclude() {
    return {
      plan: {
        select: {
          id: true,
          name: true,
          label: true,
          amount: true,
          annualAmount: true,
        },
      },
      organization: { select: { id: true, name: true, slug: true } },
      reviewer: { select: { id: true, firstName: true, lastName: true } },
    };
  }

  private buildAdminWhere(
    filters: AdminSubscriptionPaymentsQueryDto,
  ): Prisma.SubscriptionPaymentWhereInput {
    const where: Prisma.SubscriptionPaymentWhereInput = {};

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.planId) {
      where.planId = filters.planId;
    } else if (filters.planSlug) {
      where.plan = { name: { in: planNamesForSlug(filters.planSlug) } };
    }

    if (filters.dateFrom || filters.dateTo) {
      if (filters.dateFrom && !isValidYmd(filters.dateFrom)) {
        throw new BadRequestException('SUBSCRIPTION.INVALID_DATE_RANGE');
      }
      if (filters.dateTo && !isValidYmd(filters.dateTo)) {
        throw new BadRequestException('SUBSCRIPTION.INVALID_DATE_RANGE');
      }
      if (
        filters.dateFrom &&
        filters.dateTo &&
        filters.dateFrom > filters.dateTo
      ) {
        throw new BadRequestException('SUBSCRIPTION.INVALID_DATE_RANGE');
      }

      const createdAt: Prisma.DateTimeFilter = {};
      if (filters.dateFrom) {
        createdAt.gte = dayRange(filters.dateFrom).start;
      }
      if (filters.dateTo) {
        createdAt.lt = dayRange(filters.dateTo).end;
      }
      where.createdAt = createdAt;
    }

    const search = filters.search?.trim();
    if (search) {
      where.OR = [
        { reference: { contains: search, mode: 'insensitive' } },
        { organization: { name: { contains: search, mode: 'insensitive' } } },
        { organization: { slug: { contains: search, mode: 'insensitive' } } },
      ];
    }

    return where;
  }

  async openAdminProof(id: string) {
    const payment = await this.prisma.subscriptionPayment.findUnique({
      where: { id },
      select: { id: true, proofImage: true },
    });
    if (!payment) throw new NotFoundException('SUBSCRIPTION.NOT_FOUND');

    const filename = extractProofFilename(payment.proofImage);
    if (!filename) throw new NotFoundException('SUBSCRIPTION.PROOF_NOT_FOUND');

    const opened = await this.uploads.open(filename);
    if (!opened) throw new NotFoundException('SUBSCRIPTION.PROOF_NOT_FOUND');

    return { ...opened, filename };
  }

  async create(dto: CreateSubscriptionPaymentDto, userId: string) {
    const organizationId = this.getOrgId();

    const pending = await this.prisma.subscriptionPayment.findFirst({
      where: { organizationId, status: 'pending', deletedAt: null },
      select: { id: true },
    });
    if (pending) {
      throw new ConflictException('SUBSCRIPTION.PENDING_EXISTS');
    }

    const plan = await this.prisma.plan.findUnique({
      where: { id: dto.planId },
    });
    if (!plan) throw new NotFoundException('SUBSCRIPTION.PLAN_NOT_FOUND');
    if (!plan.isActive)
      throw new BadRequestException('SUBSCRIPTION.PLAN_INACTIVE');

    const billingInterval = (dto.billingInterval ??
      BILLING_INTERVAL.MONTHLY) as BillingInterval;
    let amountCents: number;
    try {
      amountCents = planAmountCents(plan, billingInterval);
    } catch {
      throw new BadRequestException('SUBSCRIPTION.ANNUAL_UNAVAILABLE');
    }

    if (dto.method === 'pago_movil') {
      if (!dto.bankId || !dto.phoneNumber || !dto.reference) {
        throw new BadRequestException('SUBSCRIPTION.PAGO_MOVIL_INCOMPLETE');
      }
    }

    const payment = await this.prisma.subscriptionPayment.create({
      data: {
        organizationId,
        planId: dto.planId,
        method: dto.method,
        amountUsd: amountCents / 100,
        billingInterval,
        status: 'pending',
        bankId: dto.bankId ?? null,
        phoneNumber: dto.phoneNumber ?? null,
        reference: dto.reference ?? null,
        proofImage: dto.proofImage ?? null,
      },
    });

    await this.auditLog.log({
      organizationId,
      userId,
      action: 'CREATE_SUBSCRIPTION_PAYMENT',
      entity: 'SubscriptionPayment',
      entityId: payment.id,
      metadata: {
        planId: dto.planId,
        billingInterval,
        amountUsd: amountCents / 100,
        method: dto.method,
      },
    });

    await this.notifyBestEffort(() =>
      this.notifyAdminsOfSubmission({
        organizationId,
        planLabel: plan.label,
        billingInterval,
        amountUsd: amountCents / 100,
        method: dto.method,
      }),
    );

    return payment;
  }

  async review(
    id: string,
    dto: ReviewSubscriptionPaymentDto,
    reviewedBy: string,
  ) {
    const payment = await this.prisma.subscriptionPayment.findUnique({
      where: { id },
      include: {
        plan: { select: { id: true, label: true, name: true } },
        organization: { select: { id: true, name: true } },
      },
    });
    if (!payment) throw new NotFoundException('SUBSCRIPTION.NOT_FOUND');
    if (payment.status !== 'pending') {
      throw new BadRequestException('SUBSCRIPTION.ALREADY_REVIEWED');
    }

    const { result, newExpiresAt } = await this.prisma.$transaction(
      async (tx) => {
        const updated = await tx.subscriptionPayment.update({
          where: { id },
          data: {
            status: dto.status,
            reviewedBy,
            reviewedAt: new Date(),
            notes: dto.notes ?? null,
          },
        });

        let expiresAt: Date | null = null;

        if (dto.status === 'approved') {
          const org = await tx.organization.findUnique({
            where: { id: payment.organizationId },
            select: { subscriptionStatus: true, subscriptionExpiresAt: true },
          });

          const now = new Date();
          const durationDays = paidPeriodDays(payment.billingInterval);

          if (
            (org?.subscriptionStatus === SUBSCRIPTION_STATUS.ACTIVE ||
              org?.subscriptionStatus === SUBSCRIPTION_STATUS.TRIALING) &&
            org?.subscriptionExpiresAt &&
            org.subscriptionExpiresAt > now
          ) {
            expiresAt = addDays(org.subscriptionExpiresAt, durationDays);
          } else {
            expiresAt = addDays(now, durationDays);
          }

          await tx.organization.update({
            where: { id: payment.organizationId },
            data: {
              planId: payment.planId,
              subscriptionStatus: SUBSCRIPTION_STATUS.ACTIVE,
              subscriptionExpiresAt: expiresAt,
              billingInterval:
                payment.billingInterval ?? BILLING_INTERVAL.MONTHLY,
            },
          });
        }

        return { result: updated, newExpiresAt: expiresAt };
      },
    );

    if (dto.status === 'approved') {
      await this.orgPlanCache.invalidate(payment.organizationId);
    }

    await this.auditLog.log({
      organizationId: payment.organizationId,
      userId: reviewedBy,
      action:
        dto.status === 'approved'
          ? 'APPROVE_SUBSCRIPTION_PAYMENT'
          : 'REJECT_SUBSCRIPTION_PAYMENT',
      entity: 'SubscriptionPayment',
      entityId: payment.id,
      metadata: {
        planId: payment.planId,
        billingInterval: payment.billingInterval,
        amountUsd: Number(payment.amountUsd),
        notes: dto.notes ?? null,
        reviewerId: reviewedBy,
        newExpiresAt: newExpiresAt?.toISOString() ?? null,
      },
    });

    await this.notifyBestEffort(() =>
      this.notifyOrganizationOfReview({
        organizationId: payment.organizationId,
        organizationName: payment.organization?.name ?? '',
        planLabel: payment.plan?.label ?? '',
        status: dto.status,
        notes: dto.notes ?? null,
        expiresAt: newExpiresAt,
      }),
    );

    return result;
  }

  private async notifyBestEffort(task: () => Promise<void>) {
    try {
      await task();
    } catch (err) {
      this.logger.warn(
        `Subscription payment notification failed: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  private async notifyAdminsOfSubmission(params: {
    organizationId: string;
    planLabel: string;
    billingInterval: string;
    amountUsd: number;
    method: string;
  }) {
    const org = await this.prisma.organization.findUnique({
      where: { id: params.organizationId },
      select: { name: true },
    });
    const recipients = await this.platformAdminEmails();
    const organizationName = org?.name ?? params.organizationId;

    await Promise.all(
      recipients.map((to) =>
        this.mail.sendSubscriptionPaymentSubmitted({
          to,
          organizationName,
          planLabel: params.planLabel,
          billingInterval: params.billingInterval,
          amountUsd: params.amountUsd,
          method: params.method,
        }),
      ),
    );
  }

  private async notifyOrganizationOfReview(params: {
    organizationId: string;
    organizationName: string;
    planLabel: string;
    status: string;
    notes: string | null;
    expiresAt: Date | null;
  }) {
    const memberships = await this.prisma.userOrganization.findMany({
      where: {
        organizationId: params.organizationId,
        role: { slug: 'executive' },
        user: { isActive: true, deletedAt: null },
      },
      select: { user: { select: { email: true } } },
    });
    const recipients = [
      ...new Set(
        memberships
          .map((row) => row.user.email)
          .filter((email): email is string => Boolean(email)),
      ),
    ];
    if (recipients.length === 0) return;

    await Promise.all(
      recipients.map((to) =>
        params.status === 'approved'
          ? this.mail.sendSubscriptionApproved({
              to,
              organizationName: params.organizationName,
              planLabel: params.planLabel,
              expiresAt: params.expiresAt,
            })
          : this.mail.sendSubscriptionRejected({
              to,
              organizationName: params.organizationName,
              planLabel: params.planLabel,
              notes: params.notes,
            }),
      ),
    );
  }

  private async platformAdminEmails(): Promise<string[]> {
    const configured = process.env.PLATFORM_ADMIN_EMAIL?.trim();
    const admins = await this.prisma.user.findMany({
      where: {
        kind: 'platform',
        isActive: true,
        deletedAt: null,
        role: { slug: { in: ['admin', 'master'] } },
      },
      select: { email: true },
    });
    return [
      ...new Set(
        [configured, ...admins.map((admin) => admin.email)].filter(
          (email): email is string => Boolean(email),
        ),
      ),
    ];
  }
}
