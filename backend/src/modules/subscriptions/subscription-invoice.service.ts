import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../tenant/context.service';
import {
  formatInvoiceNumber,
  INVOICE_DOCUMENT_TYPE,
  INVOICE_STATUS,
  invoiceCounterKey,
  resolveBillingIssuer,
  usdToCents,
} from './billing-issuer';
import { UpdateFiscalProfileDto } from './dto/update-fiscal-profile.dto';
import { SubscriptionInvoicePdfService } from './subscription-invoice-pdf.service';

type Tx = Prisma.TransactionClient;

export type IssuedInvoice = {
  id: string;
  invoiceNumber: string;
  status: string;
  documentType: string;
  issuedAt: Date;
  organizationId: string;
};

const INVOICE_LIST_SELECT = {
  id: true,
  invoiceNumber: true,
  status: true,
  documentType: true,
  issuedAt: true,
} as const;

@Injectable()
export class SubscriptionInvoiceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: ContextService,
    private readonly pdf: SubscriptionInvoicePdfService,
  ) {}

  listSelect() {
    return INVOICE_LIST_SELECT;
  }

  private getOrgId(): string {
    const ctx = this.context.getCurrent();
    if (!ctx?.organizationId) throw new ForbiddenException();
    return ctx.organizationId;
  }

  async getFiscalProfile() {
    const organizationId = this.getOrgId();
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        name: true,
        fiscalName: true,
        taxId: true,
        fiscalAddress: true,
        billingEmail: true,
      },
    });
    if (!org) throw new NotFoundException('SUBSCRIPTION.ORG_NOT_FOUND');
    return org;
  }

  async updateFiscalProfile(dto: UpdateFiscalProfileDto) {
    const organizationId = this.getOrgId();
    const data: Prisma.OrganizationUpdateInput = {};
    if (dto.fiscalName !== undefined) {
      data.fiscalName = emptyToNull(dto.fiscalName);
    }
    if (dto.taxId !== undefined) data.taxId = emptyToNull(dto.taxId);
    if (dto.fiscalAddress !== undefined) {
      data.fiscalAddress = emptyToNull(dto.fiscalAddress);
    }
    if (dto.billingEmail !== undefined) {
      data.billingEmail = emptyToNull(dto.billingEmail);
    }

    return this.prisma.organization.update({
      where: { id: organizationId },
      data,
      select: {
        id: true,
        name: true,
        fiscalName: true,
        taxId: true,
        fiscalAddress: true,
        billingEmail: true,
      },
    });
  }

  async issueForApprovedPayment(
    tx: Tx,
    params: {
      payment: {
        id: string;
        organizationId: string;
        method: string;
        reference: string | null;
        amountUsd: unknown;
        originalAmountUsd?: unknown;
        discountAmountUsd?: unknown;
        discountCodeSnapshot?: string | null;
        billingInterval: string | null;
        planId: string;
      };
      periodStart: Date;
      periodEnd: Date;
      issuedAt?: Date;
    },
  ): Promise<IssuedInvoice> {
    const existing = await tx.subscriptionInvoice.findUnique({
      where: { subscriptionPaymentId: params.payment.id },
    });
    if (existing) {
      return existing;
    }

    const issuedAt = params.issuedAt ?? new Date();
    const year = issuedAt.getUTCFullYear();
    const sequenceNumber = await this.allocateSequence(tx, year);
    const invoiceNumber = formatInvoiceNumber(year, sequenceNumber);

    const [organization, plan, rateDay] = await Promise.all([
      tx.organization.findUnique({
        where: { id: params.payment.organizationId },
        select: {
          name: true,
          fiscalName: true,
          taxId: true,
          fiscalAddress: true,
          billingEmail: true,
        },
      }),
      tx.plan.findUnique({
        where: { id: params.payment.planId },
        select: { name: true, label: true },
      }),
      tx.exchangeRateDay.findFirst({
        where: {
          organizationId: params.payment.organizationId,
          rateBcvUsd: { not: null },
        },
        orderBy: { date: 'desc' },
        select: { rateBcvUsd: true },
      }),
    ]);

    if (!organization) {
      throw new NotFoundException('SUBSCRIPTION.ORG_NOT_FOUND');
    }

    const issuer = resolveBillingIssuer();
    const totalCents = usdToCents(params.payment.amountUsd);
    const discountCents = usdToCents(params.payment.discountAmountUsd ?? 0);
    const subtotalCents =
      params.payment.originalAmountUsd != null
        ? usdToCents(params.payment.originalAmountUsd)
        : totalCents + discountCents;
    const exchangeRate =
      rateDay?.rateBcvUsd != null && Number(rateDay.rateBcvUsd) > 0
        ? Number(rateDay.rateBcvUsd)
        : null;
    const totalVes =
      exchangeRate != null
        ? Number(((totalCents / 100) * exchangeRate).toFixed(4))
        : null;

    try {
      return await tx.subscriptionInvoice.create({
        data: {
          organizationId: params.payment.organizationId,
          subscriptionPaymentId: params.payment.id,
          invoiceNumber,
          sequenceNumber,
          documentType: INVOICE_DOCUMENT_TYPE.COMMERCIAL_RECEIPT,
          status: INVOICE_STATUS.ISSUED,
          issuedAt,
          issuerName: issuer.name,
          issuerTaxId: issuer.taxId,
          issuerAddress: issuer.address,
          issuerEmail: issuer.email,
          clientOrganizationName: organization.name,
          clientFiscalName: organization.fiscalName,
          clientTaxId: organization.taxId,
          clientFiscalAddress: organization.fiscalAddress,
          clientBillingEmail: organization.billingEmail,
          planName: plan?.name ?? '',
          planLabel: plan?.label ?? '',
          billingInterval: params.payment.billingInterval ?? 'monthly',
          periodStart: params.periodStart,
          periodEnd: params.periodEnd,
          paymentMethod: params.payment.method,
          paymentReference: params.payment.reference,
          currency: 'USD',
          subtotalCents,
          discountCents,
          discountCode: params.payment.discountCodeSnapshot ?? null,
          taxCents: 0,
          totalCents,
          exchangeRate,
          totalVes,
          fiscalControlNumber: null,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const raced = await tx.subscriptionInvoice.findUnique({
          where: { subscriptionPaymentId: params.payment.id },
        });
        if (raced) return raced;
      }
      throw error;
    }
  }

  async allocateSequence(tx: Tx, year: number): Promise<number> {
    const key = invoiceCounterKey(year);
    const rows = await tx.$queryRaw<Array<{ last_value: number }>>`
      INSERT INTO platform_counters (key, last_value, updated_at)
      VALUES (${key}, 1, CURRENT_TIMESTAMP)
      ON CONFLICT (key)
      DO UPDATE SET
        last_value = platform_counters.last_value + 1,
        updated_at = CURRENT_TIMESTAMP
      RETURNING last_value
    `;
    return Number(rows[0]?.last_value ?? 1);
  }

  async renderPdfForTenant(invoiceId: string) {
    const organizationId = this.getOrgId();
    const invoice = await this.prisma.subscriptionInvoice.findFirst({
      where: { id: invoiceId, organizationId },
    });
    if (!invoice) throw new NotFoundException('SUBSCRIPTION.INVOICE_NOT_FOUND');
    return this.toPdfFile(invoice);
  }

  async renderPdfForAdmin(invoiceId: string) {
    const invoice = await this.prisma.subscriptionInvoice.findUnique({
      where: { id: invoiceId },
    });
    if (!invoice) throw new NotFoundException('SUBSCRIPTION.INVOICE_NOT_FOUND');
    return this.toPdfFile(invoice);
  }

  async renderPdfForPayment(paymentId: string) {
    const invoice = await this.prisma.subscriptionInvoice.findUnique({
      where: { subscriptionPaymentId: paymentId },
    });
    if (!invoice) return null;
    const buffer = await this.pdf.render(invoice);
    return {
      buffer,
      filename: `${invoice.invoiceNumber}.pdf`,
      invoice,
    };
  }

  private async toPdfFile(invoice: {
    invoiceNumber: string;
    documentType: string;
    status: string;
    issuedAt: Date;
    issuerName: string;
    issuerTaxId: string | null;
    issuerAddress: string | null;
    issuerEmail: string | null;
    clientOrganizationName: string;
    clientFiscalName: string | null;
    clientTaxId: string | null;
    clientFiscalAddress: string | null;
    clientBillingEmail: string | null;
    planLabel: string;
    billingInterval: string;
    periodStart: Date;
    periodEnd: Date;
    paymentMethod: string;
    paymentReference: string | null;
    currency: string;
    subtotalCents: number;
    discountCents?: number;
    discountCode?: string | null;
    taxCents: number;
    totalCents: number;
    exchangeRate: unknown;
    totalVes: unknown;
  }) {
    const buffer = await this.pdf.render(invoice);
    return {
      buffer,
      filename: `${invoice.invoiceNumber}.pdf`,
      contentType: 'application/pdf',
    };
  }
}

function emptyToNull(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}
