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
import { MailService } from '../../shared/mail/mail.service';
import { ContextService } from '../tenant/context.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { UploadsStorageService } from '../uploads/uploads-storage.service';
import {
  CreateSubscriptionPaymentDto,
  ReviewSubscriptionPaymentDto,
} from './subscription-payment.dto';
import { SUBSCRIPTION_STATUS, paidPeriodDays, addDays } from './constants';
import {
  BILLING_INTERVAL,
  planAmountCents,
  type BillingInterval,
} from '../../common/plans/plan-catalog';

const SAFE_FILENAME = /^[A-Za-z0-9._-]+$/;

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
    private readonly mail: MailService,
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

  async findAllAdmin(status?: string) {
    const where: Record<string, unknown> = {};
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
        organization: { select: { id: true, name: true, slug: true } },
        reviewer: { select: { id: true, firstName: true, lastName: true } },
      },
    });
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
    const intervalLabel =
      params.billingInterval === 'annual' ? 'anual' : 'mensual';
    const subject = `Nuevo pago de suscripción — ${org?.name ?? 'organización'}`;
    const text = [
      `Se recibió un pago de suscripción pendiente de revisión.`,
      '',
      `Organización: ${org?.name ?? params.organizationId}`,
      `Plan: ${params.planLabel}`,
      `Intervalo: ${intervalLabel}`,
      `Monto: $${params.amountUsd.toFixed(2)} USD`,
      `Método: ${params.method}`,
    ].join('\n');

    await Promise.all(
      recipients.map((to) => this.mail.send({ to, subject, text })),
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

    const approved = params.status === 'approved';
    const subject = approved
      ? `Pago de suscripción aprobado — ${params.organizationName}`
      : `Pago de suscripción rechazado — ${params.organizationName}`;
    const text = approved
      ? [
          `El pago de suscripción de ${params.organizationName} fue aprobado.`,
          `Plan: ${params.planLabel}`,
          params.expiresAt
            ? `Nueva fecha de vencimiento: ${params.expiresAt.toLocaleDateString('es-VE')}`
            : '',
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `El pago de suscripción de ${params.organizationName} fue rechazado.`,
          `Plan: ${params.planLabel}`,
          params.notes ? `Motivo: ${params.notes}` : '',
        ]
          .filter(Boolean)
          .join('\n');

    await Promise.all(
      recipients.map((to) => this.mail.send({ to, subject, text })),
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
