import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ContextService } from '../../tenant/context.service';
import { SubscriptionInvoicePdfService } from '../subscription-invoice-pdf.service';
import { SubscriptionInvoiceService } from '../subscription-invoice.service';

describe('SubscriptionInvoicePdfService', () => {
  it('renders a PDF that starts with %PDF', async () => {
    const pdf = new SubscriptionInvoicePdfService();
    const buffer = await pdf.render({
      invoiceNumber: 'CUAD-2026-000001',
      documentType: 'COMMERCIAL_RECEIPT',
      status: 'ISSUED',
      issuedAt: new Date('2026-12-23T00:00:00.000Z'),
      issuerName: 'Cuadra',
      issuerTaxId: null,
      issuerAddress: 'Venezuela',
      issuerEmail: 'billing@cuadra.app',
      clientOrganizationName: 'Acme',
      clientFiscalName: 'Acme C.A.',
      clientTaxId: 'J-12345678-9',
      clientFiscalAddress: 'Caracas',
      clientBillingEmail: 'caja@acme.test',
      planLabel: 'Negocio',
      billingInterval: 'monthly',
      periodStart: new Date('2026-12-23T00:00:00.000Z'),
      periodEnd: new Date('2027-01-22T00:00:00.000Z'),
      paymentMethod: 'pago_movil',
      paymentReference: 'REF-1',
      currency: 'USD',
      subtotalCents: 2900,
      taxCents: 0,
      totalCents: 2900,
      exchangeRate: 40.5,
      totalVes: 1174.5,
    });

    expect(buffer.subarray(0, 4).toString('utf8')).toBe('%PDF');
    expect(buffer.length).toBeGreaterThan(500);
  });
});

describe('SubscriptionInvoiceService', () => {
  const orgA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const orgB = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const paymentId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const invoiceId = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
  const planId = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';

  function createService(prisma: unknown, pdf?: { render: jest.Mock }) {
    const context = new ContextService();
    const pdfService = pdf ?? {
      render: jest.fn().mockResolvedValue(Buffer.from('%PDF-1.4 test')),
    };
    const service = new SubscriptionInvoiceService(
      prisma as never,
      context,
      pdfService as unknown as SubscriptionInvoicePdfService,
    );
    return { service, context, pdf: pdfService };
  }

  function payment() {
    return {
      id: paymentId,
      organizationId: orgA,
      method: 'cash_usd',
      reference: null,
      amountUsd: 29,
      billingInterval: 'monthly',
      planId,
    };
  }

  it('increments the platform counter atomically and formats CUAD-YYYY-######', async () => {
    const created = {
      id: invoiceId,
      invoiceNumber: 'CUAD-2026-000007',
      organizationId: orgA,
    };
    const tx = {
      subscriptionInvoice: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(created),
      },
      organization: {
        findUnique: jest.fn().mockResolvedValue({
          name: 'Acme',
          fiscalName: 'Acme C.A.',
          taxId: 'J-1',
          fiscalAddress: 'Caracas',
          billingEmail: 'caja@acme.test',
        }),
      },
      plan: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ name: 'negocio', label: 'Negocio' }),
      },
      exchangeRateDay: { findFirst: jest.fn().mockResolvedValue(null) },
      $queryRaw: jest.fn().mockResolvedValue([{ last_value: 7 }]),
    };
    const { service } = createService({});

    const invoice = await service.issueForApprovedPayment(tx as never, {
      payment: payment(),
      periodStart: new Date('2026-12-23T00:00:00.000Z'),
      periodEnd: new Date('2027-01-22T00:00:00.000Z'),
      issuedAt: new Date('2026-12-23T12:00:00.000Z'),
    });

    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(tx.subscriptionInvoice.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          invoiceNumber: 'CUAD-2026-000007',
          sequenceNumber: 7,
          documentType: 'COMMERCIAL_RECEIPT',
          taxCents: 0,
          totalCents: 2900,
          fiscalControlNumber: null,
          clientFiscalName: 'Acme C.A.',
        }),
      }),
    );
    expect(invoice.invoiceNumber).toBe('CUAD-2026-000007');
  });

  it('returns the existing invoice without allocating a new number', async () => {
    const existing = {
      id: invoiceId,
      invoiceNumber: 'CUAD-2026-000001',
      organizationId: orgA,
    };
    const tx = {
      subscriptionInvoice: {
        findUnique: jest.fn().mockResolvedValue(existing),
        create: jest.fn(),
      },
      $queryRaw: jest.fn(),
    };
    const { service } = createService({});

    const invoice = await service.issueForApprovedPayment(tx as never, {
      payment: payment(),
      periodStart: new Date(),
      periodEnd: new Date(),
    });

    expect(invoice).toBe(existing);
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(tx.subscriptionInvoice.create).not.toHaveBeenCalled();
  });

  it('returns the raced invoice when the unique payment constraint fires', async () => {
    const raced = {
      id: invoiceId,
      invoiceNumber: 'CUAD-2026-000002',
      organizationId: orgA,
    };
    const conflict = new Prisma.PrismaClientKnownRequestError('Unique', {
      code: 'P2002',
      clientVersion: '6.19.3',
    });
    const tx = {
      subscriptionInvoice: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(raced),
        create: jest.fn().mockRejectedValue(conflict),
      },
      organization: {
        findUnique: jest.fn().mockResolvedValue({
          name: 'Acme',
          fiscalName: null,
          taxId: null,
          fiscalAddress: null,
          billingEmail: null,
        }),
      },
      plan: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ name: 'negocio', label: 'Negocio' }),
      },
      exchangeRateDay: { findFirst: jest.fn().mockResolvedValue(null) },
      $queryRaw: jest.fn().mockResolvedValue([{ last_value: 2 }]),
    };
    const { service } = createService({});

    await expect(
      service.issueForApprovedPayment(tx as never, {
        payment: payment(),
        periodStart: new Date(),
        periodEnd: new Date(),
        issuedAt: new Date('2026-12-23T00:00:00.000Z'),
      }),
    ).resolves.toEqual(raced);
  });

  it('hides another organization invoice from tenant PDF download', async () => {
    const prisma = {
      subscriptionInvoice: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const { service, context } = createService(prisma);

    await context.run({ organizationId: orgA }, async () => {
      await expect(
        service.renderPdfForTenant(invoiceId),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
    expect(prisma.subscriptionInvoice.findFirst).toHaveBeenCalledWith({
      where: { id: invoiceId, organizationId: orgA },
    });
  });

  it('lets a tenant download a PDF for its own invoice', async () => {
    const invoice = {
      id: invoiceId,
      organizationId: orgA,
      invoiceNumber: 'CUAD-2026-000001',
      documentType: 'COMMERCIAL_RECEIPT',
      status: 'ISSUED',
      issuedAt: new Date(),
      issuerName: 'Cuadra',
      issuerTaxId: null,
      issuerAddress: 'Venezuela',
      issuerEmail: 'billing@cuadra.app',
      clientOrganizationName: 'Acme',
      clientFiscalName: null,
      clientTaxId: null,
      clientFiscalAddress: null,
      clientBillingEmail: null,
      planLabel: 'Negocio',
      billingInterval: 'monthly',
      periodStart: new Date(),
      periodEnd: new Date(),
      paymentMethod: 'cash_usd',
      paymentReference: null,
      currency: 'USD',
      subtotalCents: 2900,
      taxCents: 0,
      totalCents: 2900,
      exchangeRate: null,
      totalVes: null,
    };
    const prisma = {
      subscriptionInvoice: {
        findFirst: jest.fn().mockResolvedValue(invoice),
      },
    };
    const pdf = {
      render: jest.fn().mockResolvedValue(Buffer.from('%PDF-1.4 tenant')),
    };
    const { service, context } = createService(prisma, pdf);

    await context.run({ organizationId: orgA }, async () => {
      const file = await service.renderPdfForTenant(invoiceId);
      expect(file.buffer.subarray(0, 4).toString('utf8')).toBe('%PDF');
      expect(file.filename).toBe('CUAD-2026-000001.pdf');
    });
  });

  it('lets platform admin download any invoice PDF', async () => {
    const prisma = {
      subscriptionInvoice: {
        findUnique: jest.fn().mockResolvedValue({
          invoiceNumber: 'CUAD-2026-000003',
        }),
      },
    };
    const pdf = {
      render: jest.fn().mockResolvedValue(Buffer.from('%PDF-1.4 admin')),
    };
    const { service } = createService(prisma, pdf);

    const file = await service.renderPdfForAdmin(invoiceId);
    expect(file.buffer.subarray(0, 4).toString('utf8')).toBe('%PDF');
    expect(prisma.subscriptionInvoice.findUnique).toHaveBeenCalledWith({
      where: { id: invoiceId },
    });
  });

  it('does not use org B context when resolving tenant invoices', async () => {
    const prisma = {
      subscriptionInvoice: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const { service, context } = createService(prisma);
    await context.run({ organizationId: orgB }, async () => {
      await expect(
        service.renderPdfForTenant(invoiceId),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
    expect(prisma.subscriptionInvoice.findFirst).toHaveBeenCalledWith({
      where: { id: invoiceId, organizationId: orgB },
    });
  });
});
