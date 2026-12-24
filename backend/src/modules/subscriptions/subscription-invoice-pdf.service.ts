import { Injectable } from '@nestjs/common';
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from 'pdf-lib';
import { COMMERCIAL_RECEIPT_NOTICE } from './billing-issuer';

export type InvoicePdfSnapshot = {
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
};

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;

const OBSIDIAN = rgb(0x11 / 255, 0x13 / 255, 0x15 / 255);
const TEAL = rgb(0x14 / 255, 0xb8 / 255, 0xa6 / 255);
const MUTED = rgb(0x5b / 255, 0x64 / 255, 0x70 / 255);
const WHITE = rgb(0xf5 / 255, 0xf7 / 255, 0xfa / 255);
const RULE = rgb(0xd5 / 255, 0xdb / 255, 0xe3 / 255);
const TOTAL_BG = rgb(0xf0 / 255, 0xfd / 255, 0xfa / 255);

function formatDate(value: Date): string {
  return value.toLocaleDateString('es-VE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'UTC',
  });
}

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)} USD`;
}

function methodLabel(method: string): string {
  if (method === 'pago_movil') return 'Pago Móvil';
  if (method === 'cash_usd') return 'Efectivo USD';
  if (method === 'courtesy') return 'Cortesía';
  return method;
}

function intervalLabel(interval: string): string {
  return interval === 'annual' ? 'Anual' : 'Mensual';
}

function dash(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : '—';
}

function winAnsi(text: string): string {
  return Array.from(text)
    .map((char) => (char.charCodeAt(0) <= 255 ? char : '?'))
    .join('');
}

@Injectable()
export class SubscriptionInvoicePdfService {
  async render(invoice: InvoicePdfSnapshot): Promise<Buffer> {
    const pdf = await PDFDocument.create();
    pdf.setTitle(`Comprobante ${invoice.invoiceNumber}`);
    pdf.setAuthor(invoice.issuerName);
    pdf.setSubject(COMMERCIAL_RECEIPT_NOTICE);

    const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

    this.draw(page, invoice, regular, bold);
    const bytes = await pdf.save();
    return Buffer.from(bytes);
  }

  private draw(
    page: PDFPage,
    invoice: InvoicePdfSnapshot,
    regular: PDFFont,
    bold: PDFFont,
  ) {
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 86,
      width: PAGE_WIDTH,
      height: 86,
      color: OBSIDIAN,
    });
    page.drawText('CUADRA', {
      x: MARGIN,
      y: PAGE_HEIGHT - 42,
      size: 22,
      font: bold,
      color: TEAL,
    });
    page.drawText('Comprobante comercial de suscripción', {
      x: MARGIN,
      y: PAGE_HEIGHT - 62,
      size: 10,
      font: regular,
      color: WHITE,
    });

    const numberWidth = bold.widthOfTextAtSize(invoice.invoiceNumber, 12);
    page.drawText(invoice.invoiceNumber, {
      x: PAGE_WIDTH - MARGIN - numberWidth,
      y: PAGE_HEIGHT - 40,
      size: 12,
      font: bold,
      color: TEAL,
    });
    const issued = `Emitido: ${formatDate(invoice.issuedAt)}`;
    const issuedWidth = regular.widthOfTextAtSize(issued, 9);
    page.drawText(issued, {
      x: PAGE_WIDTH - MARGIN - issuedWidth,
      y: PAGE_HEIGHT - 56,
      size: 9,
      font: regular,
      color: WHITE,
    });

    let y = PAGE_HEIGHT - 116;
    y = this.sectionTitle(page, 'Emisor', y, bold);
    y = this.kv(page, 'Razón social', invoice.issuerName, y, regular);
    y = this.kv(page, 'RIF', dash(invoice.issuerTaxId), y, regular);
    y = this.kv(page, 'Dirección', dash(invoice.issuerAddress), y, regular);
    y = this.kv(page, 'Correo', dash(invoice.issuerEmail), y, regular);

    y -= 10;
    y = this.sectionTitle(page, 'Cliente', y, bold);
    y = this.kv(
      page,
      'Organización',
      invoice.clientOrganizationName,
      y,
      regular,
    );
    y = this.kv(
      page,
      'Razón social',
      dash(invoice.clientFiscalName ?? invoice.clientOrganizationName),
      y,
      regular,
    );
    y = this.kv(page, 'RIF / documento', dash(invoice.clientTaxId), y, regular);
    y = this.kv(
      page,
      'Dirección fiscal',
      dash(invoice.clientFiscalAddress),
      y,
      regular,
    );
    y = this.kv(
      page,
      'Correo de facturación',
      dash(invoice.clientBillingEmail),
      y,
      regular,
    );

    y -= 18;
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_WIDTH - MARGIN, y },
      thickness: 1,
      color: RULE,
    });
    y -= 18;
    page.drawText('Concepto', {
      x: MARGIN,
      y,
      size: 10,
      font: bold,
      color: OBSIDIAN,
    });
    page.drawText('Período', {
      x: MARGIN + 230,
      y,
      size: 10,
      font: bold,
      color: OBSIDIAN,
    });
    const importe = 'Importe';
    page.drawText(importe, {
      x: PAGE_WIDTH - MARGIN - bold.widthOfTextAtSize(importe, 10),
      y,
      size: 10,
      font: bold,
      color: OBSIDIAN,
    });
    y -= 10;
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_WIDTH - MARGIN, y },
      thickness: 1.5,
      color: TEAL,
    });
    y -= 18;

    const concept = winAnsi(
      `Suscripción ${invoice.planLabel} (${intervalLabel(invoice.billingInterval)})`,
    );
    page.drawText(concept, {
      x: MARGIN,
      y,
      size: 10,
      font: regular,
      color: OBSIDIAN,
    });
    page.drawText(
      `${formatDate(invoice.periodStart)} - ${formatDate(invoice.periodEnd)}`,
      {
        x: MARGIN + 230,
        y,
        size: 10,
        font: regular,
        color: OBSIDIAN,
      },
    );
    const lineAmount = formatUsd(invoice.subtotalCents);
    page.drawText(lineAmount, {
      x: PAGE_WIDTH - MARGIN - regular.widthOfTextAtSize(lineAmount, 10),
      y,
      size: 10,
      font: regular,
      color: OBSIDIAN,
    });

    y -= 28;
    y = this.kv(
      page,
      'Método de pago',
      methodLabel(invoice.paymentMethod),
      y,
      regular,
    );
    y = this.kv(page, 'Referencia', dash(invoice.paymentReference), y, regular);
    y = this.kv(page, 'Subtotal', formatUsd(invoice.subtotalCents), y, regular);
    const discountCents = invoice.discountCents ?? 0;
    if (discountCents > 0) {
      const discountLabel = invoice.discountCode
        ? `Descuento (${invoice.discountCode})`
        : 'Descuento';
      y = this.kv(
        page,
        discountLabel,
        `-${formatUsd(discountCents)}`,
        y,
        regular,
      );
    }
    y = this.kv(page, 'Impuesto', formatUsd(invoice.taxCents), y, regular);

    y -= 10;
    page.drawRectangle({
      x: MARGIN,
      y: y - 24,
      width: PAGE_WIDTH - MARGIN * 2,
      height: 36,
      color: TOTAL_BG,
    });
    page.drawText('Total', {
      x: MARGIN + 12,
      y: y - 10,
      size: 12,
      font: bold,
      color: OBSIDIAN,
    });
    const totalLabel = formatUsd(invoice.totalCents);
    page.drawText(totalLabel, {
      x: PAGE_WIDTH - MARGIN - 12 - bold.widthOfTextAtSize(totalLabel, 14),
      y: y - 12,
      size: 14,
      font: bold,
      color: TEAL,
    });
    y -= 48;

    const rate = Number(invoice.exchangeRate);
    const ves = Number(invoice.totalVes);
    if (Number.isFinite(rate) && rate > 0 && Number.isFinite(ves)) {
      y = this.kv(
        page,
        'Tasa BCV (referencial)',
        `${rate.toFixed(4)} VES/USD`,
        y,
        regular,
      );
      y = this.kv(
        page,
        'Equivalente VES (referencial)',
        `Bs. ${ves.toFixed(2)}`,
        y,
        regular,
      );
    }

    const footerY = 64;
    page.drawLine({
      start: { x: MARGIN, y: footerY + 22 },
      end: { x: PAGE_WIDTH - MARGIN, y: footerY + 22 },
      thickness: 1,
      color: RULE,
    });
    this.centered(
      page,
      COMMERCIAL_RECEIPT_NOTICE,
      footerY + 8,
      regular,
      8,
      MUTED,
    );
    this.centered(
      page,
      'Este documento acredita el pago de la suscripción. No es una factura fiscal SENIAT ni tiene número de control fiscal.',
      footerY - 6,
      regular,
      8,
      MUTED,
    );
  }

  private sectionTitle(
    page: PDFPage,
    title: string,
    y: number,
    bold: PDFFont,
  ): number {
    page.drawText(title, {
      x: MARGIN,
      y,
      size: 11,
      font: bold,
      color: TEAL,
    });
    return y - 16;
  }

  private kv(
    page: PDFPage,
    label: string,
    value: string,
    y: number,
    regular: PDFFont,
  ): number {
    page.drawText(winAnsi(label), {
      x: MARGIN,
      y,
      size: 9,
      font: regular,
      color: MUTED,
    });
    page.drawText(winAnsi(value).slice(0, 70), {
      x: MARGIN + 150,
      y,
      size: 9,
      font: regular,
      color: OBSIDIAN,
    });
    return y - 14;
  }

  private centered(
    page: PDFPage,
    text: string,
    y: number,
    font: PDFFont,
    size: number,
    color: ReturnType<typeof rgb>,
  ) {
    const safe = winAnsi(text);
    const width = font.widthOfTextAtSize(safe, size);
    page.drawText(safe, {
      x: (PAGE_WIDTH - width) / 2,
      y,
      size,
      font,
      color,
    });
  }
}
