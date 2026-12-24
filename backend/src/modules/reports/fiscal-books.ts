import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../shared/prisma/prisma.service';

export const FISCAL_BOOK_TYPES = [
  'fiscal_sales_book',
  'fiscal_purchases_book',
  'fiscal_igtf_summary',
] as const;

export type FiscalBookType = (typeof FISCAL_BOOK_TYPES)[number];

export const IGTF_RATE = 0.03;
export const EM_DASH = '—';
export const SALE_TRANSACTION_TYPE = '01-Reg';

const PAYMENT_METHOD_LABELS: Record<number, string> = {
  1: 'cash',
  2: 'pago_movil',
  3: 'transfer',
  4: 'card',
  5: 'mixed',
  6: 'credit',
  7: 'cashea',
};

export function isFiscalBookType(type: string): type is FiscalBookType {
  return (FISCAL_BOOK_TYPES as readonly string[]).includes(type);
}

export function round2(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function asNumber(value: unknown): number {
  if (value == null || value === '') return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function recordedControlNumber(value: unknown): string {
  if (typeof value !== 'string') return EM_DASH;
  const trimmed = value.trim();
  return trimmed ? trimmed : EM_DASH;
}

export function paymentMethodLabel(method: unknown): string {
  const code = Number(method);
  return PAYMENT_METHOD_LABELS[code] ?? String(method ?? '');
}

export function isForeignCurrency(currency: unknown): boolean {
  return (
    String(currency ?? '')
      .trim()
      .toUpperCase() === 'USD'
  );
}

export function igtfOnForeignAmount(amount: number): number {
  return round2(Math.max(0, asNumber(amount)) * IGTF_RATE);
}

export function convertUsdToBs(usd: number, rate: number): number {
  return round2(asNumber(usd) * asNumber(rate));
}

export function caracasYmd(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function currentCaracasMonthRange(date: Date = new Date()): {
  dateFrom: string;
  dateTo: string;
} {
  const ymd = caracasYmd(date);
  const year = Number(ymd.slice(0, 4));
  const month = Number(ymd.slice(5, 7));
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const prefix = ymd.slice(0, 7);
  return {
    dateFrom: `${prefix}-01`,
    dateTo: `${prefix}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function applyFiscalBookDefaults(
  type: string,
  params: Record<string, unknown>,
  companyId?: string,
  now: Date = new Date(),
): Record<string, unknown> {
  if (!isFiscalBookType(type)) return { ...params };
  const next = { ...params };
  const range = currentCaracasMonthRange(now);
  if (!next.dateFrom) next.dateFrom = range.dateFrom;
  if (!next.dateTo) next.dateTo = range.dateTo;
  if (companyId && !next.companyId) next.companyId = companyId;
  return next;
}

export interface SaleTaxSplit {
  exemptBs: number;
  taxableBaseBs: number;
  ivaBs: number;
  ivaRate: number;
}

export function splitSaleTax(input: {
  exemptBs?: unknown;
  taxableBaseBs?: unknown;
  ivaBs?: unknown;
  ivaRate?: unknown;
  amountBs?: unknown;
}): SaleTaxSplit {
  const exemptBs = round2(asNumber(input.exemptBs));
  const taxableBaseBs = round2(asNumber(input.taxableBaseBs));
  const ivaBs = round2(asNumber(input.ivaBs));
  let ivaRate = round2(asNumber(input.ivaRate));
  if (ivaRate <= 0 && taxableBaseBs > 0 && ivaBs > 0) {
    ivaRate = round2((ivaBs / taxableBaseBs) * 100);
  }
  if (taxableBaseBs <= 0 && exemptBs <= 0) {
    const amount = round2(asNumber(input.amountBs));
    if (ivaBs > 0) {
      return {
        exemptBs: 0,
        taxableBaseBs: amount,
        ivaBs,
        ivaRate: ivaRate || (amount > 0 ? round2((ivaBs / amount) * 100) : 0),
      };
    }
    return { exemptBs: amount, taxableBaseBs: 0, ivaBs: 0, ivaRate: 0 };
  }
  return { exemptBs, taxableBaseBs, ivaBs, ivaRate };
}

export function recordedSalesWithholding(input: {
  ivaBs: number;
  withholdingPercentage?: unknown;
  withholdingAmount?: unknown;
}): number {
  const recorded = asNumber(input.withholdingAmount);
  if (recorded > 0) return round2(recorded);
  const pct = asNumber(input.withholdingPercentage);
  if (pct === 75 || pct === 100) {
    return round2(asNumber(input.ivaBs) * (pct / 100));
  }
  return 0;
}

export interface PurchaseTaxSplit {
  totalBs: number;
  totalUsd: number;
  exemptBs: number;
  taxableBaseBs: number;
  ivaBs: number;
  ivaRate: number;
}

export function splitPurchaseTax(input: {
  amountBs?: unknown;
  amountUsd?: unknown;
  baseAmountBs?: unknown;
  ivaAmountBs?: unknown;
}): PurchaseTaxSplit {
  const ivaBs = round2(asNumber(input.ivaAmountBs));
  let taxableBaseBs = round2(asNumber(input.baseAmountBs));
  let totalBs = round2(asNumber(input.amountBs));
  const totalUsd = round2(asNumber(input.amountUsd));

  if (taxableBaseBs <= 0 && ivaBs > 0 && totalBs > ivaBs) {
    taxableBaseBs = round2(totalBs - ivaBs);
  }
  if (totalBs <= 0) {
    totalBs = round2(taxableBaseBs + ivaBs);
  }
  if (taxableBaseBs <= 0 && ivaBs <= 0) {
    return {
      totalBs,
      totalUsd,
      exemptBs: totalBs,
      taxableBaseBs: 0,
      ivaBs: 0,
      ivaRate: 0,
    };
  }
  const exemptBs = round2(Math.max(0, totalBs - taxableBaseBs - ivaBs));
  const ivaRate = taxableBaseBs > 0 ? round2((ivaBs / taxableBaseBs) * 100) : 0;
  return { totalBs, totalUsd, exemptBs, taxableBaseBs, ivaBs, ivaRate };
}

export function mapSalesBookRow(raw: Record<string, unknown>) {
  const tax = splitSaleTax({
    exemptBs: raw.exempt_bs,
    taxableBaseBs: raw.taxable_base_bs,
    ivaBs: raw.iva_bs,
    ivaRate: raw.iva_rate,
    amountBs: raw.amount_bs,
  });
  const rate = asNumber(raw.exchange_rate);
  const igtfBaseUsd = round2(asNumber(raw.igtf_base_usd));
  const igtfBaseBs = convertUsdToBs(igtfBaseUsd, rate);
  const igtfUsd = igtfOnForeignAmount(igtfBaseUsd);
  const igtfBs = convertUsdToBs(igtfUsd, rate);
  const withheld = recordedSalesWithholding({
    ivaBs: tax.ivaBs,
    withholdingPercentage: raw.withholding_percentage,
    withholdingAmount: raw.withholding_amount,
  });

  return {
    date: raw.date,
    document_number: String(raw.document_number ?? ''),
    control_number: recordedControlNumber(raw.control_number),
    customer_rif: String(raw.customer_rif ?? ''),
    customer_name: String(raw.customer_name ?? ''),
    transaction_type: SALE_TRANSACTION_TYPE,
    total_bs: round2(asNumber(raw.amount_bs) + tax.ivaBs),
    total_usd: round2(asNumber(raw.amount_usd) + asNumber(raw.iva_usd)),
    exempt_bs: tax.exemptBs,
    taxable_base_bs: tax.taxableBaseBs,
    iva_rate: tax.ivaRate,
    iva_bs: tax.ivaBs,
    iva_withheld_bs: withheld,
    igtf_base_usd: igtfBaseUsd,
    igtf_base_bs: igtfBaseBs,
    igtf_usd: igtfUsd,
    igtf_bs: igtfBs,
  };
}

export function mapPurchasesBookRow(raw: Record<string, unknown>) {
  const tax = splitPurchaseTax({
    amountBs: raw.amount_bs,
    amountUsd: raw.amount_usd,
    baseAmountBs: raw.base_amount_bs,
    ivaAmountBs: raw.iva_amount_bs,
  });
  return {
    date: raw.date,
    invoice_number: String(raw.invoice_number ?? ''),
    control_number: recordedControlNumber(raw.control_number),
    supplier_rif: String(raw.supplier_rif ?? ''),
    supplier_name: String(raw.supplier_name ?? ''),
    total_bs: tax.totalBs,
    total_usd: tax.totalUsd,
    exempt_bs: tax.exemptBs,
    taxable_base_bs: tax.taxableBaseBs,
    iva_rate: tax.ivaRate,
    iva_credit_bs: tax.ivaBs,
    iva_withheld_bs: round2(asNumber(raw.iva_withheld_bs)),
  };
}

export function mapIgtfPaymentRow(raw: Record<string, unknown>) {
  const currency = String(raw.currency ?? 'VES').toUpperCase();
  const amount = round2(asNumber(raw.amount));
  const rate = asNumber(raw.exchange_rate);
  const foreign = isForeignCurrency(currency);
  const amountUsd = foreign ? amount : rate > 0 ? round2(amount / rate) : 0;
  const amountBs = foreign ? convertUsdToBs(amount, rate) : amount;
  const igtfUsd = foreign ? igtfOnForeignAmount(amountUsd) : 0;
  const igtfBs = foreign ? convertUsdToBs(igtfUsd, rate) : 0;

  return {
    date: raw.date,
    document_number: String(raw.document_number ?? ''),
    payment_method: Number(raw.payment_method) || 0,
    payment_method_label: paymentMethodLabel(raw.payment_method),
    currency,
    foreign_currency: foreign,
    amount_usd: amountUsd,
    amount_bs: amountBs,
    exchange_rate: rate,
    igtf_base_usd: foreign ? amountUsd : 0,
    igtf_base_bs: foreign ? amountBs : 0,
    igtf_usd: igtfUsd,
    igtf_bs: igtfBs,
  };
}

function companyIdParam(params: Record<string, unknown>): string {
  return typeof params.companyId === 'string' ? params.companyId.trim() : '';
}

function caracasDateFilter(
  columnSql: Prisma.Sql,
  dateFrom?: string,
  dateTo?: string,
) {
  if (dateFrom && dateTo) {
    return Prisma.sql`AND ${columnSql} >= ((${dateFrom}::date)::timestamp AT TIME ZONE 'America/Caracas') AND ${columnSql} < (((${dateTo}::date + INTERVAL '1 day')::timestamp) AT TIME ZONE 'America/Caracas')`;
  }
  if (dateFrom) {
    return Prisma.sql`AND ${columnSql} >= ((${dateFrom}::date)::timestamp AT TIME ZONE 'America/Caracas')`;
  }
  if (dateTo) {
    return Prisma.sql`AND ${columnSql} < (((${dateTo}::date + INTERVAL '1 day')::timestamp) AT TIME ZONE 'America/Caracas')`;
  }
  return Prisma.sql``;
}

function saleCompanyFilter(companyId: string) {
  return companyId
    ? Prisma.sql`AND s.company_id = ${companyId}::uuid`
    : Prisma.sql``;
}

function purchaseCompanyFilter(companyId: string) {
  return companyId
    ? Prisma.sql`AND (
        EXISTS (
          SELECT 1 FROM stocks st
          WHERE st.id_purchase_order = po.id
            AND st.deleted_at IS NULL
            AND st.company_id = ${companyId}::uuid
        )
        OR NOT EXISTS (
          SELECT 1 FROM stocks st
          WHERE st.id_purchase_order = po.id
            AND st.deleted_at IS NULL
        )
      )`
    : Prisma.sql``;
}

async function queryRows(
  prisma: PrismaService,
  sql: Prisma.Sql,
): Promise<Record<string, unknown>[]> {
  const rows = await prisma.$queryRaw<Record<string, unknown>[]>(sql);
  return Array.isArray(rows) ? rows : [];
}

export async function fiscalSalesBookQuery(
  orgId: string,
  params: Record<string, unknown>,
  prisma: PrismaService,
) {
  const dateFrom = params.dateFrom as string | undefined;
  const dateTo = params.dateTo as string | undefined;
  const companyId = companyIdParam(params);
  const dateFilter = caracasDateFilter(Prisma.sql`s.date`, dateFrom, dateTo);
  const companyFilter = saleCompanyFilter(companyId);

  const rows = await queryRows(
    prisma,
    Prisma.sql`
    SELECT
      (s.date AT TIME ZONE 'America/Caracas')::date AS date,
      COALESCE(s.code, '') AS document_number,
      '' AS control_number,
      COALESCE(c.id_card_number, '') AS customer_rif,
      TRIM(COALESCE(c.first_name, '') || ' ' || COALESCE(c.last_name, '')) AS customer_name,
      COALESCE(s.amount, 0) AS amount_bs,
      COALESCE(s.amount_usd, 0) AS amount_usd,
      COALESCE(s.total_tax, 0) AS iva_bs,
      COALESCE(s.total_tax_usd, 0) AS iva_usd,
      COALESCE(s.withholding_percentage, 0) AS withholding_percentage,
      COALESCE(s.withholding_amount, 0) AS withholding_amount,
      COALESCE(s.exchange_rate, s.official_exchange_rate, 0) AS exchange_rate,
      COALESCE((
        SELECT SUM(sd.subtotal)
        FROM sale_details sd
        WHERE sd.id_sale = s.id
          AND COALESCE(sd.tax_percentage, 0) = 0
      ), 0) AS exempt_bs,
      COALESCE((
        SELECT SUM(sd.subtotal)
        FROM sale_details sd
        WHERE sd.id_sale = s.id
          AND COALESCE(sd.tax_percentage, 0) > 0
      ), 0) AS taxable_base_bs,
      COALESCE((
        SELECT MAX(sd.tax_percentage)
        FROM sale_details sd
        WHERE sd.id_sale = s.id
      ), 0) AS iva_rate,
      COALESCE((
        SELECT SUM(sp.amount)
        FROM sale_payments sp
        WHERE sp.sale_id = s.id
          AND UPPER(sp.currency) = 'USD'
          AND sp.method <> 6
      ), 0) AS igtf_base_usd
    FROM sales s
    LEFT JOIN customers c ON c.id = s.id_customer
    WHERE s.organization_id = ${orgId}::uuid
      AND s.deleted_at IS NULL
      AND s.status = 'ISSUED'
      ${companyFilter}
      ${dateFilter}
    ORDER BY s.date ASC, s.code ASC
  `,
  );

  return rows.map((row) => mapSalesBookRow(row));
}

export async function fiscalPurchasesBookQuery(
  orgId: string,
  params: Record<string, unknown>,
  prisma: PrismaService,
) {
  const dateFrom = params.dateFrom as string | undefined;
  const dateTo = params.dateTo as string | undefined;
  const companyId = companyIdParam(params);
  const dateFilter = caracasDateFilter(
    Prisma.sql`COALESCE(ap.issue_date, po.date, po.created_at)`,
    dateFrom,
    dateTo,
  );
  const companyFilter = purchaseCompanyFilter(companyId);

  const rows = await queryRows(
    prisma,
    Prisma.sql`
    SELECT
      (COALESCE(ap.issue_date, po.date, po.created_at) AT TIME ZONE 'America/Caracas')::date AS date,
      COALESCE(NULLIF(batch.invoice_number, ''), po.code, '') AS invoice_number,
      COALESCE(batch.invoice_control_number, '') AS control_number,
      COALESCE(sup.tax_id, '') AS supplier_rif,
      COALESCE(sup.company_name, '') AS supplier_name,
      COALESCE(po.amount, 0) AS amount_bs,
      COALESCE(po.amount_usd, 0) AS amount_usd,
      COALESCE(po.base_amount, 0) AS base_amount_bs,
      COALESCE(po.iva_amount, 0) AS iva_amount_bs,
      COALESCE(wh.withheld_amount, 0) AS iva_withheld_bs
    FROM purchase_orders po
    JOIN suppliers sup ON sup.id = po.id_supplier
    LEFT JOIN LATERAL (
      SELECT ap.issue_date
      FROM accounts_payable ap
      WHERE ap.id_purchase_order = po.id
        AND ap.deleted_at IS NULL
      ORDER BY ap.created_at ASC
      LIMIT 1
    ) ap ON true
    LEFT JOIN LATERAL (
      SELECT b.invoice_number, b.invoice_control_number
      FROM stocks st
      JOIN batches b ON b.id = st.id_batch
      WHERE st.id_purchase_order = po.id
        AND st.deleted_at IS NULL
        AND b.deleted_at IS NULL
      ORDER BY b.invoice_date ASC NULLS LAST, b.created_at ASC
      LIMIT 1
    ) batch ON true
    LEFT JOIN LATERAL (
      SELECT COALESCE(SUM(w.withheld_amount), 0) AS withheld_amount
      FROM withholding_records w
      WHERE w.id_purchase_order = po.id
        AND w.deleted_at IS NULL
        AND w.type = 'IVA'
    ) wh ON true
    WHERE po.organization_id = ${orgId}::uuid
      AND po.deleted_at IS NULL
      AND (sup.deleted_at IS NULL)
      AND po.status IN ('ISSUED', 'RECEIVED')
      ${companyFilter}
      ${dateFilter}
    ORDER BY COALESCE(ap.issue_date, po.date, po.created_at) ASC, po.code ASC
  `,
  );

  return rows.map((row) => mapPurchasesBookRow(row));
}

export async function fiscalIgtfSummaryQuery(
  orgId: string,
  params: Record<string, unknown>,
  prisma: PrismaService,
) {
  const dateFrom = params.dateFrom as string | undefined;
  const dateTo = params.dateTo as string | undefined;
  const companyId = companyIdParam(params);
  const dateFilter = caracasDateFilter(Prisma.sql`s.date`, dateFrom, dateTo);
  const companyFilter = saleCompanyFilter(companyId);

  const rows = await queryRows(
    prisma,
    Prisma.sql`
    SELECT
      (s.date AT TIME ZONE 'America/Caracas')::date AS date,
      COALESCE(s.code, '') AS document_number,
      sp.method AS payment_method,
      UPPER(sp.currency) AS currency,
      COALESCE(sp.amount, 0) AS amount,
      COALESCE(
        s.exchange_rate,
        s.official_exchange_rate,
        (
          SELECT d.rate_bcv_usd
          FROM exchange_rate_days d
          WHERE d.organization_id = s.organization_id
            AND d.rate_bcv_usd IS NOT NULL
          ORDER BY d.date DESC
          LIMIT 1
        ),
        0
      ) AS exchange_rate
    FROM sale_payments sp
    JOIN sales s ON s.id = sp.sale_id
    WHERE s.organization_id = ${orgId}::uuid
      AND sp.organization_id = ${orgId}::uuid
      AND s.deleted_at IS NULL
      AND s.status = 'ISSUED'
      AND sp.method <> 6
      ${companyFilter}
      ${dateFilter}
    ORDER BY s.date ASC, s.code ASC, sp.created_at ASC
  `,
  );

  return rows.map((row) => mapIgtfPaymentRow(row));
}
