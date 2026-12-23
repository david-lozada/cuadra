import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../shared/prisma/prisma.service';
import {
  DYNAMIC_METRICS,
  getSourceCatalog,
  isDynamicSource,
  type DynamicGroupBy,
  type DynamicMetric,
  type DynamicOperator,
  type DynamicSource,
  type FilterFieldDef,
} from './dynamic-report.catalog';
import type {
  DynamicReportFilterDto,
  DynamicReportQueryDto,
} from './dto/dynamic-report-query.dto';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TEXT = 200;
const MAX_IN = 50;
const ROW_LIMIT = 500;

export interface MoneyValue {
  usd: number;
  ves: number;
}

export interface DynamicReportRow {
  key: string;
  label: string;
  values: Record<string, number | MoneyValue>;
  share: number;
}

export interface DynamicKpi {
  key: DynamicMetric | 'profit';
  value: number | MoneyValue;
  previous?: number | MoneyValue;
  deltaPct: number | null;
}

export interface DynamicReportResult {
  source: DynamicSource;
  groupBy: DynamicGroupBy;
  metrics: DynamicMetric[];
  rows: DynamicReportRow[];
  totals: Record<string, number | MoneyValue>;
  kpis: DynamicKpi[];
  groupCount: number;
  compare: {
    dateFrom: string;
    dateTo: string;
    totals: Record<string, number | MoneyValue>;
  } | null;
  generatedAt: string;
}

interface RawRow {
  group_key: string | null;
  group_label: string | null;
  count?: unknown;
  units?: unknown;
  revenue_usd?: unknown;
  revenue_ves?: unknown;
  cost_usd?: unknown;
  cost_ves?: unknown;
  tax_usd?: unknown;
  tax_ves?: unknown;
  discounts_usd?: unknown;
  discounts_ves?: unknown;
  withholding_usd?: unknown;
  withholding_ves?: unknown;
  balance_usd?: unknown;
  balance_ves?: unknown;
  inventory_value_usd?: unknown;
  inventory_value_ves?: unknown;
}

export function assertSafeDate(value: string | undefined, field: string): void {
  if (value === undefined || value === '') return;
  if (!ISO_DATE.test(value)) {
    throw new BadRequestException({
      code: 'REPORT_DYN_001',
      message: `Invalid ${field}; expected YYYY-MM-DD`,
    });
  }
}

function asNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  if (value && typeof value === 'object' && 'toNumber' in value) {
    const n = (value as { toNumber: () => number }).toNumber();
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function money(usd: unknown, ves: unknown): MoneyValue {
  return { usd: round2(asNumber(usd)), ves: round2(asNumber(ves)) };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isMoneyMetric(metric: DynamicMetric): boolean {
  return (
    metric === 'revenue' ||
    metric === 'cost' ||
    metric === 'tax' ||
    metric === 'discounts' ||
    metric === 'withholding' ||
    metric === 'balance' ||
    metric === 'inventory_value' ||
    metric === 'avg_ticket'
  );
}

export function validateDynamicQuery(dto: DynamicReportQueryDto): void {
  if (!isDynamicSource(dto.source)) {
    throw new BadRequestException({
      code: 'REPORT_DYN_002',
      message: 'Unknown report source',
    });
  }
  const catalog = getSourceCatalog(dto.source);
  if (!catalog.groupBy.includes(dto.groupBy)) {
    throw new BadRequestException({
      code: 'REPORT_DYN_003',
      message: `groupBy "${dto.groupBy}" is not valid for source "${dto.source}"`,
    });
  }
  if (!dto.metrics?.length) {
    throw new BadRequestException({
      code: 'REPORT_DYN_004',
      message: 'At least one metric is required',
    });
  }
  for (const metric of dto.metrics) {
    if (!catalog.metrics.includes(metric) && metric !== 'avg_ticket') {
      throw new BadRequestException({
        code: 'REPORT_DYN_005',
        message: `metric "${metric}" is not valid for source "${dto.source}"`,
      });
    }
    if (!(DYNAMIC_METRICS as readonly string[]).includes(metric)) {
      throw new BadRequestException({
        code: 'REPORT_DYN_005',
        message: `Unknown metric "${metric}"`,
      });
    }
  }
  assertSafeDate(dto.dateFrom, 'dateFrom');
  assertSafeDate(dto.dateTo, 'dateTo');
  for (const filter of dto.filters ?? []) {
    if (isEmptyFilterValue(filter)) continue;
    validateFilter(catalog.filters, filter);
  }
}

function isEmptyFilterValue(filter: DynamicReportFilterDto): boolean {
  if (filter.value === undefined || filter.value === null) return true;
  if (typeof filter.value === 'string' && filter.value.trim() === '')
    return true;
  if (Array.isArray(filter.value) && filter.value.length === 0) return true;
  return false;
}

function validateFilter(
  fields: readonly FilterFieldDef[],
  filter: DynamicReportFilterDto,
): void {
  const def = fields.find((f) => f.key === filter.field);
  if (!def) {
    throw new BadRequestException({
      code: 'REPORT_DYN_006',
      message: `Unknown filter field "${filter.field}"`,
    });
  }
  if (!def.operators.includes(filter.operator)) {
    throw new BadRequestException({
      code: 'REPORT_DYN_007',
      message: `Operator "${filter.operator}" is not valid for field "${filter.field}"`,
    });
  }
  validateFilterValue(def, filter.operator, filter.value);
}

function validateFilterValue(
  def: FilterFieldDef,
  operator: DynamicOperator,
  value: unknown,
): void {
  if (operator === 'between') {
    if (!Array.isArray(value) || value.length !== 2) {
      throw new BadRequestException({
        code: 'REPORT_DYN_008',
        message: `Filter "${def.key}" between requires [from, to]`,
      });
    }
    validateScalar(def, value[0]);
    validateScalar(def, value[1]);
    return;
  }
  if (operator === 'in') {
    if (!Array.isArray(value) || value.length === 0 || value.length > MAX_IN) {
      throw new BadRequestException({
        code: 'REPORT_DYN_008',
        message: `Filter "${def.key}" in requires 1-${MAX_IN} values`,
      });
    }
    for (const item of value) validateScalar(def, item);
    return;
  }
  validateScalar(def, value);
}

function validateScalar(def: FilterFieldDef, value: unknown): void {
  if (def.valueType === 'number') {
    const n = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(n)) {
      throw new BadRequestException({
        code: 'REPORT_DYN_008',
        message: `Filter "${def.key}" requires a number`,
      });
    }
    return;
  }
  if (def.valueType === 'date') {
    if (typeof value !== 'string' || !ISO_DATE.test(value)) {
      throw new BadRequestException({
        code: 'REPORT_DYN_008',
        message: `Filter "${def.key}" requires YYYY-MM-DD`,
      });
    }
    return;
  }
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new BadRequestException({
      code: 'REPORT_DYN_008',
      message: `Filter "${def.key}" requires a string or number`,
    });
  }
  const text = String(value);
  if (text.length === 0 || text.length > MAX_TEXT) {
    throw new BadRequestException({
      code: 'REPORT_DYN_008',
      message: `Filter "${def.key}" value length is invalid`,
    });
  }
}

function previousPeriod(
  dateFrom?: string,
  dateTo?: string,
): { dateFrom: string; dateTo: string } | null {
  if (!dateFrom || !dateTo) return null;
  const from = new Date(`${dateFrom}T00:00:00.000Z`);
  const to = new Date(`${dateTo}T00:00:00.000Z`);
  const days = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
  const prevTo = new Date(from);
  prevTo.setUTCDate(prevTo.getUTCDate() - 1);
  const prevFrom = new Date(prevTo);
  prevFrom.setUTCDate(prevFrom.getUTCDate() - (days - 1));
  return {
    dateFrom: prevFrom.toISOString().slice(0, 10),
    dateTo: prevTo.toISOString().slice(0, 10),
  };
}

function dateRangeSql(
  column: Prisma.Sql,
  dateFrom?: string,
  dateTo?: string,
): Prisma.Sql {
  if (dateFrom && dateTo) {
    return Prisma.sql`AND ${column} >= ((${dateFrom}::date)::timestamp AT TIME ZONE 'America/Caracas') AND ${column} < (((${dateTo}::date + INTERVAL '1 day')::timestamp) AT TIME ZONE 'America/Caracas')`;
  }
  if (dateFrom) {
    return Prisma.sql`AND ${column} >= ((${dateFrom}::date)::timestamp AT TIME ZONE 'America/Caracas')`;
  }
  if (dateTo) {
    return Prisma.sql`AND ${column} < (((${dateTo}::date + INTERVAL '1 day')::timestamp) AT TIME ZONE 'America/Caracas')`;
  }
  return Prisma.sql``;
}

function compareSql(
  column: Prisma.Sql,
  operator: DynamicOperator,
  value: unknown,
  valueType: FilterFieldDef['valueType'],
): Prisma.Sql {
  const cast = (v: unknown): unknown => {
    if (valueType === 'number') return Number(v);
    return String(v);
  };

  switch (operator) {
    case 'eq':
      return Prisma.sql`${column} = ${cast(value)}`;
    case 'neq':
      return Prisma.sql`${column} <> ${cast(value)}`;
    case 'gt':
      return Prisma.sql`${column} > ${cast(value)}`;
    case 'gte':
      return Prisma.sql`${column} >= ${cast(value)}`;
    case 'lt':
      return Prisma.sql`${column} < ${cast(value)}`;
    case 'lte':
      return Prisma.sql`${column} <= ${cast(value)}`;
    case 'contains':
      return Prisma.sql`${column} ILIKE ${'%' + String(value) + '%'}`;
    case 'in': {
      const items = (value as unknown[]).map(cast);
      return Prisma.sql`${column} IN (${Prisma.join(items)})`;
    }
    case 'between': {
      const [from, to] = value as unknown[];
      return Prisma.sql`${column} BETWEEN ${cast(from)} AND ${cast(to)}`;
    }
    default:
      throw new BadRequestException({
        code: 'REPORT_DYN_007',
        message: 'Unsupported operator',
      });
  }
}

function salesFilterColumn(field: string): Prisma.Sql | null {
  switch (field) {
    case 'status':
      return Prisma.sql`COALESCE(s.status, 'DRAFT')`;
    case 'category':
      return Prisma.sql`COALESCE(cat.name, 'Sin categoría')`;
    case 'payment_method':
      return Prisma.sql`s.payment_method::text`;
    case 'customer':
      return Prisma.sql`COALESCE(c.first_name || ' ' || c.last_name, '')`;
    case 'product':
      return Prisma.sql`COALESCE(p.name, '')`;
    case 'cashier':
      return Prisma.sql`COALESCE(u.first_name || ' ' || u.last_name, '')`;
    case 'date':
      return Prisma.sql`s.date::date`;
    case 'revenue':
      return Prisma.sql`COALESCE(s.amount_usd, 0)`;
    default:
      return null;
  }
}

function inventoryFilterColumn(field: string): Prisma.Sql | null {
  switch (field) {
    case 'status':
      return Prisma.sql`CASE WHEN p.available THEN 'available' ELSE 'unavailable' END`;
    case 'category':
      return Prisma.sql`COALESCE(cat.name, 'Sin categoría')`;
    case 'product':
      return Prisma.sql`p.name`;
    case 'supplier':
      return Prisma.sql`COALESCE(sup.company_name, '')`;
    case 'units':
      return Prisma.sql`p.total_existence`;
    default:
      return null;
  }
}

function poFilterColumn(field: string): Prisma.Sql | null {
  switch (field) {
    case 'status':
      return Prisma.sql`COALESCE(po.status, 'DRAFT')`;
    case 'supplier':
      return Prisma.sql`COALESCE(sup.company_name, '')`;
    case 'product':
      return Prisma.sql`COALESCE(p.name, '')`;
    case 'date':
      return Prisma.sql`COALESCE(po.date, po.created_at)::date`;
    case 'revenue':
      return Prisma.sql`COALESCE(po.amount_usd, 0)`;
    default:
      return null;
  }
}

function arFilterColumn(field: string): Prisma.Sql | null {
  switch (field) {
    case 'status':
      return Prisma.sql`CASE WHEN COALESCE(ar.status, 0) = 1 THEN 'paid' WHEN ar.due_date::date < CURRENT_DATE AND (COALESCE(ar.amount,0) - COALESCE(ar.credit,0)) > 0 THEN 'overdue' ELSE 'open' END`;
    case 'customer':
      return Prisma.sql`COALESCE(c.first_name || ' ' || c.last_name, '')`;
    case 'date':
      return Prisma.sql`COALESCE(ar.issue_date, ar.created_at)::date`;
    case 'balance':
      return Prisma.sql`(COALESCE(ar.amount_usd, 0) - CASE WHEN COALESCE(ar.amount,0) = 0 THEN 0 ELSE COALESCE(ar.credit,0) * COALESCE(ar.amount_usd,0) / NULLIF(ar.amount,0) END)`;
    default:
      return null;
  }
}

function apFilterColumn(field: string): Prisma.Sql | null {
  switch (field) {
    case 'status':
      return Prisma.sql`CASE WHEN COALESCE(ap.status, 0) = 1 THEN 'paid' WHEN ap.due_date::date < CURRENT_DATE AND (COALESCE(ap.amount,0) - COALESCE(ap.credit,0)) > 0 THEN 'overdue' ELSE 'open' END`;
    case 'supplier':
      return Prisma.sql`COALESCE(sup.company_name, '')`;
    case 'date':
      return Prisma.sql`COALESCE(ap.issue_date, ap.created_at)::date`;
    case 'balance':
      return Prisma.sql`(COALESCE(ap.amount_usd, 0) - CASE WHEN COALESCE(ap.amount,0) = 0 THEN 0 ELSE COALESCE(ap.credit,0) * COALESCE(ap.amount_usd,0) / NULLIF(ap.amount,0) END)`;
    default:
      return null;
  }
}

function cashFilterColumn(field: string): Prisma.Sql | null {
  switch (field) {
    case 'status':
      return Prisma.sql`rs.status::text`;
    case 'cashier':
      return Prisma.sql`COALESCE(u.first_name || ' ' || u.last_name, '')`;
    case 'date':
      return Prisma.sql`rs.opened_at::date`;
    default:
      return null;
  }
}

function customerFilterColumn(field: string): Prisma.Sql | null {
  switch (field) {
    case 'status':
      return Prisma.sql`CASE WHEN c.available THEN 'available' ELSE 'unavailable' END`;
    case 'customer':
      return Prisma.sql`COALESCE(c.first_name || ' ' || c.last_name, '')`;
    case 'date':
      return Prisma.sql`c.created_at::date`;
    default:
      return null;
  }
}

function filtersSql(
  source: DynamicSource,
  filters: DynamicReportFilterDto[] | undefined,
): Prisma.Sql {
  if (!filters?.length) return Prisma.sql``;
  const catalog = getSourceCatalog(source);
  const parts: Prisma.Sql[] = [];
  for (const filter of filters) {
    if (isEmptyFilterValue(filter)) continue;
    const def = catalog.filters.find((f) => f.key === filter.field);
    if (!def) continue;
    const column = filterColumn(source, filter.field);
    if (!column) continue;
    parts.push(
      Prisma.sql`AND ${compareSql(column, filter.operator, filter.value, def.valueType)}`,
    );
  }
  if (!parts.length) return Prisma.sql``;
  return Prisma.join(parts, ' ');
}

function filterColumn(source: DynamicSource, field: string): Prisma.Sql | null {
  switch (source) {
    case 'sales':
      return salesFilterColumn(field);
    case 'inventory':
      return inventoryFilterColumn(field);
    case 'purchase_orders':
      return poFilterColumn(field);
    case 'receivables':
      return arFilterColumn(field);
    case 'payables':
      return apFilterColumn(field);
    case 'cash_registers':
      return cashFilterColumn(field);
    case 'customers':
      return customerFilterColumn(field);
  }
}

function salesGroup(groupBy: DynamicGroupBy): {
  key: Prisma.Sql;
  label: Prisma.Sql;
  lineLevel: boolean;
} {
  switch (groupBy) {
    case 'day':
      return {
        key: Prisma.sql`to_char(s.date, 'YYYY-MM-DD')`,
        label: Prisma.sql`to_char(s.date, 'YYYY-MM-DD')`,
        lineLevel: false,
      };
    case 'week':
      return {
        key: Prisma.sql`to_char(date_trunc('week', s.date), 'YYYY-MM-DD')`,
        label: Prisma.sql`to_char(date_trunc('week', s.date), 'YYYY-MM-DD')`,
        lineLevel: false,
      };
    case 'month':
      return {
        key: Prisma.sql`to_char(s.date, 'YYYY-MM')`,
        label: Prisma.sql`to_char(s.date, 'YYYY-MM')`,
        lineLevel: false,
      };
    case 'category':
      return {
        key: Prisma.sql`COALESCE(cat.id::text, 'none')`,
        label: Prisma.sql`COALESCE(cat.name, 'Sin categoría')`,
        lineLevel: true,
      };
    case 'product':
      return {
        key: Prisma.sql`COALESCE(p.id::text, 'none')`,
        label: Prisma.sql`COALESCE(p.name, 'Sin producto')`,
        lineLevel: true,
      };
    case 'payment_method':
      return {
        key: Prisma.sql`COALESCE(s.payment_method::text, '0')`,
        label: Prisma.sql`COALESCE(s.payment_method::text, '0')`,
        lineLevel: false,
      };
    case 'customer':
      return {
        key: Prisma.sql`COALESCE(c.id::text, 'none')`,
        label: Prisma.sql`COALESCE(c.first_name || ' ' || c.last_name, 'Sin cliente')`,
        lineLevel: false,
      };
    case 'cashier':
      return {
        key: Prisma.sql`COALESCE(u.id::text, 'none')`,
        label: Prisma.sql`COALESCE(u.first_name || ' ' || u.last_name, 'Sin cajero')`,
        lineLevel: false,
      };
    case 'status':
      return {
        key: Prisma.sql`COALESCE(s.status, 'DRAFT')`,
        label: Prisma.sql`COALESCE(s.status, 'DRAFT')`,
        lineLevel: false,
      };
    default:
      return {
        key: Prisma.sql`'all'`,
        label: Prisma.sql`'all'`,
        lineLevel: false,
      };
  }
}

export function buildSalesQuery(
  orgId: string,
  dto: DynamicReportQueryDto,
): Prisma.Sql {
  const group = salesGroup(dto.groupBy);
  const filters = filtersSql('sales', dto.filters);
  const dates = dateRangeSql(Prisma.sql`s.date`, dto.dateFrom, dto.dateTo);

  if (group.lineLevel) {
    return Prisma.sql`
      SELECT
        ${group.key} AS group_key,
        ${group.label} AS group_label,
        COUNT(DISTINCT s.id)::int AS count,
        COALESCE(SUM(sd.quantity), 0)::int AS units,
        COALESCE(SUM(sd.subtotal_usd), 0) AS revenue_usd,
        COALESCE(SUM(sd.subtotal), 0) AS revenue_ves,
        COALESCE(SUM(COALESCE(sd.unit_cost_usd, p.base_cost, 0) * COALESCE(sd.quantity, 0)), 0) AS cost_usd,
        COALESCE(SUM(COALESCE(sd.unit_cost_usd, p.base_cost, 0) * COALESCE(sd.quantity, 0) * COALESCE(s.exchange_rate, 0)), 0) AS cost_ves,
        SUM(sd.tax_amount_usd) AS tax_usd,
        SUM(sd.tax_amount) AS tax_ves,
        0::numeric AS discounts_usd,
        0::numeric AS discounts_ves,
        COALESCE(SUM(
          CASE
            WHEN COALESCE(s.amount_usd, 0) = 0 THEN 0
            ELSE COALESCE(s.withholding_amount_usd, 0) * COALESCE(sd.subtotal_usd, 0) / s.amount_usd
          END
        ), 0) AS withholding_usd,
        COALESCE(SUM(
          CASE
            WHEN COALESCE(s.amount, 0) = 0 THEN 0
            ELSE COALESCE(s.withholding_amount, 0) * COALESCE(sd.subtotal, 0) / s.amount
          END
        ), 0) AS withholding_ves
      FROM sale_details sd
      JOIN sales s ON s.id = sd.id_sale
      JOIN products p ON p.id = sd.id_product
      LEFT JOIN categories cat ON cat.id = p.id_category
      LEFT JOIN customers c ON c.id = s.id_customer
      LEFT JOIN caja_aperturas rs ON rs.id = s.caja_apertura_id
      LEFT JOIN users u ON u.id = rs.user_id
      WHERE s.organization_id = ${orgId}::uuid
        AND s.deleted_at IS NULL
        AND p.deleted_at IS NULL
        AND (s.status IS NULL OR s.status IN ('DRAFT', 'ISSUED'))
        ${dates}
        ${filters}
      GROUP BY 1, 2
      ORDER BY revenue_usd DESC
      LIMIT ${ROW_LIMIT}
    `;
  }

  return Prisma.sql`
    WITH scoped AS (
      SELECT DISTINCT s.*
      FROM sales s
      LEFT JOIN customers c ON c.id = s.id_customer
      LEFT JOIN caja_aperturas rs ON rs.id = s.caja_apertura_id
      LEFT JOIN users u ON u.id = rs.user_id
      LEFT JOIN sale_details sd ON sd.id_sale = s.id
      LEFT JOIN products p ON p.id = sd.id_product
      LEFT JOIN categories cat ON cat.id = p.id_category
      WHERE s.organization_id = ${orgId}::uuid
        AND s.deleted_at IS NULL
        AND (s.status IS NULL OR s.status IN ('DRAFT', 'ISSUED'))
        ${dates}
        ${filters}
    ),
    lines AS (
      SELECT
        sd.id_sale,
        COALESCE(SUM(sd.quantity), 0) AS units,
        COALESCE(SUM(COALESCE(sd.unit_cost_usd, p.base_cost, 0) * COALESCE(sd.quantity, 0)), 0) AS cost_usd,
        COALESCE(SUM(sd.subtotal_usd), 0) AS revenue_usd,
        COALESCE(SUM(sd.subtotal), 0) AS revenue_ves,
        SUM(sd.tax_amount_usd) AS tax_usd,
        SUM(sd.tax_amount) AS tax_ves
      FROM sale_details sd
      JOIN products p ON p.id = sd.id_product
      WHERE sd.id_sale IN (SELECT id FROM scoped)
      GROUP BY sd.id_sale
    )
    SELECT
      ${group.key} AS group_key,
      ${group.label} AS group_label,
      COUNT(*)::int AS count,
      COALESCE(SUM(lines.units), 0)::int AS units,
      COALESCE(SUM(COALESCE(lines.revenue_usd, s.amount_usd)), 0) AS revenue_usd,
      COALESCE(SUM(COALESCE(lines.revenue_ves, s.amount)), 0) AS revenue_ves,
      COALESCE(SUM(lines.cost_usd), 0) AS cost_usd,
      COALESCE(SUM(lines.cost_usd * COALESCE(s.exchange_rate, 0)), 0) AS cost_ves,
      COALESCE(SUM(COALESCE(lines.tax_usd, s.total_tax_usd)), 0) AS tax_usd,
      COALESCE(SUM(COALESCE(lines.tax_ves, s.total_tax)), 0) AS tax_ves,
      0::numeric AS discounts_usd,
      0::numeric AS discounts_ves,
      COALESCE(SUM(s.withholding_amount_usd), 0) AS withholding_usd,
      COALESCE(SUM(s.withholding_amount), 0) AS withholding_ves
    FROM scoped s
    LEFT JOIN lines ON lines.id_sale = s.id
    LEFT JOIN customers c ON c.id = s.id_customer
    LEFT JOIN caja_aperturas rs ON rs.id = s.caja_apertura_id
    LEFT JOIN users u ON u.id = rs.user_id
    GROUP BY 1, 2
    ORDER BY revenue_usd DESC
    LIMIT ${ROW_LIMIT}
  `;
}

function inventoryGroup(groupBy: DynamicGroupBy): {
  key: Prisma.Sql;
  label: Prisma.Sql;
} {
  switch (groupBy) {
    case 'category':
      return {
        key: Prisma.sql`COALESCE(cat.id::text, 'none')`,
        label: Prisma.sql`COALESCE(cat.name, 'Sin categoría')`,
      };
    case 'product':
      return {
        key: Prisma.sql`p.id::text`,
        label: Prisma.sql`p.name`,
      };
    case 'supplier':
      return {
        key: Prisma.sql`COALESCE(sup.id::text, 'none')`,
        label: Prisma.sql`COALESCE(sup.company_name, 'Sin proveedor')`,
      };
    case 'status':
      return {
        key: Prisma.sql`CASE WHEN p.total_existence <= p.min_stock THEN 'low' WHEN p.available THEN 'available' ELSE 'unavailable' END`,
        label: Prisma.sql`CASE WHEN p.total_existence <= p.min_stock THEN 'low' WHEN p.available THEN 'available' ELSE 'unavailable' END`,
      };
    default:
      return { key: Prisma.sql`'all'`, label: Prisma.sql`'all'` };
  }
}

export function buildInventoryQuery(
  orgId: string,
  dto: DynamicReportQueryDto,
): Prisma.Sql {
  const group = inventoryGroup(dto.groupBy);
  const filters = filtersSql('inventory', dto.filters);
  return Prisma.sql`
    SELECT
      ${group.key} AS group_key,
      ${group.label} AS group_label,
      COUNT(*)::int AS count,
      COALESCE(SUM(p.total_existence), 0)::int AS units,
      COALESCE(SUM(COALESCE(p.base_cost, 0) * p.total_existence), 0) AS cost_usd,
      COALESCE(SUM(COALESCE(p.base_cost, 0) * COALESCE(bcv.rate_bcv_usd, 0) * p.total_existence), 0) AS cost_ves,
      COALESCE(SUM(COALESCE(p.dollar_price, 0) * p.total_existence), 0) AS inventory_value_usd,
      COALESCE(SUM(COALESCE(p.price, 0) * p.total_existence), 0) AS inventory_value_ves,
      COALESCE(SUM(COALESCE(p.dollar_price, 0) * p.total_existence), 0) AS revenue_usd,
      COALESCE(SUM(COALESCE(p.price, 0) * p.total_existence), 0) AS revenue_ves
    FROM products p
    LEFT JOIN categories cat ON cat.id = p.id_category
    LEFT JOIN LATERAL (
      SELECT st.id_supplier
      FROM stocks st
      WHERE st.id_product = p.id
        AND st.deleted_at IS NULL
        AND st.id_supplier IS NOT NULL
      ORDER BY st.updated_at DESC
      LIMIT 1
    ) st ON true
    LEFT JOIN suppliers sup ON sup.id = st.id_supplier
    LEFT JOIN LATERAL (
      SELECT erd.rate_bcv_usd
      FROM exchange_rate_days erd
      WHERE erd.organization_id = p.organization_id
      ORDER BY erd.date DESC
      LIMIT 1
    ) bcv ON true
    WHERE p.organization_id = ${orgId}::uuid
      AND p.deleted_at IS NULL
      ${filters}
    GROUP BY 1, 2
    ORDER BY inventory_value_usd DESC
    LIMIT ${ROW_LIMIT}
  `;
}

function poGroup(groupBy: DynamicGroupBy): {
  key: Prisma.Sql;
  label: Prisma.Sql;
  lineLevel: boolean;
} {
  switch (groupBy) {
    case 'day':
      return {
        key: Prisma.sql`to_char(COALESCE(po.date, po.created_at), 'YYYY-MM-DD')`,
        label: Prisma.sql`to_char(COALESCE(po.date, po.created_at), 'YYYY-MM-DD')`,
        lineLevel: false,
      };
    case 'week':
      return {
        key: Prisma.sql`to_char(date_trunc('week', COALESCE(po.date, po.created_at)), 'YYYY-MM-DD')`,
        label: Prisma.sql`to_char(date_trunc('week', COALESCE(po.date, po.created_at)), 'YYYY-MM-DD')`,
        lineLevel: false,
      };
    case 'month':
      return {
        key: Prisma.sql`to_char(COALESCE(po.date, po.created_at), 'YYYY-MM')`,
        label: Prisma.sql`to_char(COALESCE(po.date, po.created_at), 'YYYY-MM')`,
        lineLevel: false,
      };
    case 'supplier':
      return {
        key: Prisma.sql`sup.id::text`,
        label: Prisma.sql`sup.company_name`,
        lineLevel: false,
      };
    case 'status':
      return {
        key: Prisma.sql`COALESCE(po.status, 'DRAFT')`,
        label: Prisma.sql`COALESCE(po.status, 'DRAFT')`,
        lineLevel: false,
      };
    case 'product':
      return {
        key: Prisma.sql`p.id::text`,
        label: Prisma.sql`p.name`,
        lineLevel: true,
      };
    default:
      return {
        key: Prisma.sql`'all'`,
        label: Prisma.sql`'all'`,
        lineLevel: false,
      };
  }
}

export function buildPurchaseOrdersQuery(
  orgId: string,
  dto: DynamicReportQueryDto,
): Prisma.Sql {
  const group = poGroup(dto.groupBy);
  const filters = filtersSql('purchase_orders', dto.filters);
  const dates = dateRangeSql(
    Prisma.sql`COALESCE(po.date, po.created_at)`,
    dto.dateFrom,
    dto.dateTo,
  );

  if (group.lineLevel) {
    return Prisma.sql`
      SELECT
        ${group.key} AS group_key,
        ${group.label} AS group_label,
        COUNT(DISTINCT po.id)::int AS count,
        COALESCE(SUM(pod.quantity), 0)::int AS units,
        COALESCE(SUM(pod.subtotal_usd), 0) AS revenue_usd,
        COALESCE(SUM(pod.subtotal), 0) AS revenue_ves,
        COALESCE(SUM(pod.subtotal_usd), 0) AS cost_usd,
        COALESCE(SUM(pod.subtotal), 0) AS cost_ves,
        0::numeric AS tax_usd,
        0::numeric AS tax_ves
      FROM purchase_order_details pod
      JOIN purchase_orders po ON po.id = pod.id_purchase_order
      JOIN products p ON p.id = pod.id_product
      JOIN suppliers sup ON sup.id = po.id_supplier
      WHERE po.organization_id = ${orgId}::uuid
        AND po.deleted_at IS NULL
        ${dates}
        ${filters}
      GROUP BY 1, 2
      ORDER BY revenue_usd DESC
      LIMIT ${ROW_LIMIT}
    `;
  }

  return Prisma.sql`
    SELECT
      ${group.key} AS group_key,
      ${group.label} AS group_label,
      COUNT(*)::int AS count,
      COALESCE(SUM(lines.units), 0)::int AS units,
      COALESCE(SUM(po.amount_usd), 0) AS revenue_usd,
      COALESCE(SUM(po.amount), 0) AS revenue_ves,
      COALESCE(SUM(po.base_amount_usd), 0) AS cost_usd,
      COALESCE(SUM(po.base_amount), 0) AS cost_ves,
      COALESCE(SUM(po.iva_amount_usd), 0) AS tax_usd,
      COALESCE(SUM(po.iva_amount), 0) AS tax_ves
    FROM purchase_orders po
    JOIN suppliers sup ON sup.id = po.id_supplier
    LEFT JOIN (
      SELECT id_purchase_order, COALESCE(SUM(quantity), 0) AS units
      FROM purchase_order_details
      GROUP BY id_purchase_order
    ) lines ON lines.id_purchase_order = po.id
    WHERE po.organization_id = ${orgId}::uuid
      AND po.deleted_at IS NULL
      ${dates}
      ${filters}
    GROUP BY 1, 2
    ORDER BY revenue_usd DESC
    LIMIT ${ROW_LIMIT}
  `;
}

function arGroup(groupBy: DynamicGroupBy): {
  key: Prisma.Sql;
  label: Prisma.Sql;
} {
  switch (groupBy) {
    case 'day':
      return {
        key: Prisma.sql`to_char(COALESCE(ar.issue_date, ar.created_at), 'YYYY-MM-DD')`,
        label: Prisma.sql`to_char(COALESCE(ar.issue_date, ar.created_at), 'YYYY-MM-DD')`,
      };
    case 'week':
      return {
        key: Prisma.sql`to_char(date_trunc('week', COALESCE(ar.issue_date, ar.created_at)), 'YYYY-MM-DD')`,
        label: Prisma.sql`to_char(date_trunc('week', COALESCE(ar.issue_date, ar.created_at)), 'YYYY-MM-DD')`,
      };
    case 'month':
      return {
        key: Prisma.sql`to_char(COALESCE(ar.issue_date, ar.created_at), 'YYYY-MM')`,
        label: Prisma.sql`to_char(COALESCE(ar.issue_date, ar.created_at), 'YYYY-MM')`,
      };
    case 'customer':
      return {
        key: Prisma.sql`COALESCE(c.id::text, 'none')`,
        label: Prisma.sql`COALESCE(c.first_name || ' ' || c.last_name, 'Sin cliente')`,
      };
    case 'status':
      return {
        key: Prisma.sql`CASE WHEN COALESCE(ar.status, 0) = 1 THEN 'paid' WHEN ar.due_date::date < CURRENT_DATE AND (COALESCE(ar.amount,0) - COALESCE(ar.credit,0)) > 0 THEN 'overdue' ELSE 'open' END`,
        label: Prisma.sql`CASE WHEN COALESCE(ar.status, 0) = 1 THEN 'paid' WHEN ar.due_date::date < CURRENT_DATE AND (COALESCE(ar.amount,0) - COALESCE(ar.credit,0)) > 0 THEN 'overdue' ELSE 'open' END`,
      };
    default:
      return { key: Prisma.sql`'all'`, label: Prisma.sql`'all'` };
  }
}

export function buildReceivablesQuery(
  orgId: string,
  dto: DynamicReportQueryDto,
): Prisma.Sql {
  const group = arGroup(dto.groupBy);
  const filters = filtersSql('receivables', dto.filters);
  const dates = dateRangeSql(
    Prisma.sql`COALESCE(ar.issue_date, ar.created_at)`,
    dto.dateFrom,
    dto.dateTo,
  );
  return Prisma.sql`
    SELECT
      ${group.key} AS group_key,
      ${group.label} AS group_label,
      COUNT(*)::int AS count,
      COALESCE(SUM(ar.amount_usd), 0) AS revenue_usd,
      COALESCE(SUM(ar.amount), 0) AS revenue_ves,
      COALESCE(SUM(COALESCE(ar.amount_usd, 0) - CASE WHEN COALESCE(ar.amount, 0) = 0 THEN 0 ELSE COALESCE(ar.credit, 0) * COALESCE(ar.amount_usd, 0) / NULLIF(ar.amount, 0) END), 0) AS balance_usd,
      COALESCE(SUM(COALESCE(ar.amount, 0) - COALESCE(ar.credit, 0)), 0) AS balance_ves
    FROM accounts_receivable ar
    LEFT JOIN sales s ON s.id = ar.id_sale
    LEFT JOIN customers c ON c.id = s.id_customer
    WHERE ar.organization_id = ${orgId}::uuid
      AND ar.deleted_at IS NULL
      ${dates}
      ${filters}
    GROUP BY 1, 2
    ORDER BY balance_usd DESC
    LIMIT ${ROW_LIMIT}
  `;
}

function apGroup(groupBy: DynamicGroupBy): {
  key: Prisma.Sql;
  label: Prisma.Sql;
} {
  switch (groupBy) {
    case 'day':
      return {
        key: Prisma.sql`to_char(COALESCE(ap.issue_date, ap.created_at), 'YYYY-MM-DD')`,
        label: Prisma.sql`to_char(COALESCE(ap.issue_date, ap.created_at), 'YYYY-MM-DD')`,
      };
    case 'week':
      return {
        key: Prisma.sql`to_char(date_trunc('week', COALESCE(ap.issue_date, ap.created_at)), 'YYYY-MM-DD')`,
        label: Prisma.sql`to_char(date_trunc('week', COALESCE(ap.issue_date, ap.created_at)), 'YYYY-MM-DD')`,
      };
    case 'month':
      return {
        key: Prisma.sql`to_char(COALESCE(ap.issue_date, ap.created_at), 'YYYY-MM')`,
        label: Prisma.sql`to_char(COALESCE(ap.issue_date, ap.created_at), 'YYYY-MM')`,
      };
    case 'supplier':
      return {
        key: Prisma.sql`COALESCE(sup.id::text, 'none')`,
        label: Prisma.sql`COALESCE(sup.company_name, 'Sin proveedor')`,
      };
    case 'status':
      return {
        key: Prisma.sql`CASE WHEN COALESCE(ap.status, 0) = 1 THEN 'paid' WHEN ap.due_date::date < CURRENT_DATE AND (COALESCE(ap.amount,0) - COALESCE(ap.credit,0)) > 0 THEN 'overdue' ELSE 'open' END`,
        label: Prisma.sql`CASE WHEN COALESCE(ap.status, 0) = 1 THEN 'paid' WHEN ap.due_date::date < CURRENT_DATE AND (COALESCE(ap.amount,0) - COALESCE(ap.credit,0)) > 0 THEN 'overdue' ELSE 'open' END`,
      };
    default:
      return { key: Prisma.sql`'all'`, label: Prisma.sql`'all'` };
  }
}

export function buildPayablesQuery(
  orgId: string,
  dto: DynamicReportQueryDto,
): Prisma.Sql {
  const group = apGroup(dto.groupBy);
  const filters = filtersSql('payables', dto.filters);
  const dates = dateRangeSql(
    Prisma.sql`COALESCE(ap.issue_date, ap.created_at)`,
    dto.dateFrom,
    dto.dateTo,
  );
  return Prisma.sql`
    SELECT
      ${group.key} AS group_key,
      ${group.label} AS group_label,
      COUNT(*)::int AS count,
      COALESCE(SUM(ap.amount_usd), 0) AS revenue_usd,
      COALESCE(SUM(ap.amount), 0) AS revenue_ves,
      COALESCE(SUM(COALESCE(ap.amount_usd, 0) - CASE WHEN COALESCE(ap.amount, 0) = 0 THEN 0 ELSE COALESCE(ap.credit, 0) * COALESCE(ap.amount_usd, 0) / NULLIF(ap.amount, 0) END), 0) AS balance_usd,
      COALESCE(SUM(COALESCE(ap.amount, 0) - COALESCE(ap.credit, 0)), 0) AS balance_ves
    FROM accounts_payable ap
    JOIN purchase_orders po ON po.id = ap.id_purchase_order
    JOIN suppliers sup ON sup.id = po.id_supplier
    WHERE ap.organization_id = ${orgId}::uuid
      AND ap.deleted_at IS NULL
      ${dates}
      ${filters}
    GROUP BY 1, 2
    ORDER BY balance_usd DESC
    LIMIT ${ROW_LIMIT}
  `;
}

function cashGroup(groupBy: DynamicGroupBy): {
  key: Prisma.Sql;
  label: Prisma.Sql;
} {
  switch (groupBy) {
    case 'day':
      return {
        key: Prisma.sql`to_char(rs.opened_at, 'YYYY-MM-DD')`,
        label: Prisma.sql`to_char(rs.opened_at, 'YYYY-MM-DD')`,
      };
    case 'week':
      return {
        key: Prisma.sql`to_char(date_trunc('week', rs.opened_at), 'YYYY-MM-DD')`,
        label: Prisma.sql`to_char(date_trunc('week', rs.opened_at), 'YYYY-MM-DD')`,
      };
    case 'month':
      return {
        key: Prisma.sql`to_char(rs.opened_at, 'YYYY-MM')`,
        label: Prisma.sql`to_char(rs.opened_at, 'YYYY-MM')`,
      };
    case 'cashier':
      return {
        key: Prisma.sql`u.id::text`,
        label: Prisma.sql`COALESCE(u.first_name || ' ' || u.last_name, 'Sin cajero')`,
      };
    case 'status':
      return {
        key: Prisma.sql`rs.status::text`,
        label: Prisma.sql`rs.status::text`,
      };
    default:
      return { key: Prisma.sql`'all'`, label: Prisma.sql`'all'` };
  }
}

export function buildCashRegistersQuery(
  orgId: string,
  dto: DynamicReportQueryDto,
): Prisma.Sql {
  const group = cashGroup(dto.groupBy);
  const filters = filtersSql('cash_registers', dto.filters);
  const dates = dateRangeSql(
    Prisma.sql`rs.opened_at`,
    dto.dateFrom,
    dto.dateTo,
  );
  return Prisma.sql`
    SELECT
      ${group.key} AS group_key,
      ${group.label} AS group_label,
      COUNT(DISTINCT rs.id)::int AS count,
      COALESCE(SUM(s.amount_usd), 0) AS revenue_usd,
      COALESCE(SUM(s.amount), 0) AS revenue_ves,
      COALESCE(SUM(lines.units), 0)::int AS units
    FROM caja_aperturas rs
    JOIN users u ON u.id = rs.user_id
    LEFT JOIN sales s ON s.caja_apertura_id = rs.id
      AND s.deleted_at IS NULL
      AND (s.status IS NULL OR s.status IN ('DRAFT', 'ISSUED'))
    LEFT JOIN (
      SELECT id_sale, COALESCE(SUM(quantity), 0) AS units
      FROM sale_details
      GROUP BY id_sale
    ) lines ON lines.id_sale = s.id
    WHERE rs.organization_id = ${orgId}::uuid
      ${dates}
      ${filters}
    GROUP BY 1, 2
    ORDER BY revenue_usd DESC
    LIMIT ${ROW_LIMIT}
  `;
}

function customerGroup(groupBy: DynamicGroupBy): {
  key: Prisma.Sql;
  label: Prisma.Sql;
} {
  switch (groupBy) {
    case 'customer':
      return {
        key: Prisma.sql`c.id::text`,
        label: Prisma.sql`c.first_name || ' ' || c.last_name`,
      };
    case 'status':
      return {
        key: Prisma.sql`CASE WHEN c.available THEN 'available' ELSE 'unavailable' END`,
        label: Prisma.sql`CASE WHEN c.available THEN 'available' ELSE 'unavailable' END`,
      };
    case 'day':
      return {
        key: Prisma.sql`to_char(c.created_at, 'YYYY-MM-DD')`,
        label: Prisma.sql`to_char(c.created_at, 'YYYY-MM-DD')`,
      };
    case 'month':
      return {
        key: Prisma.sql`to_char(c.created_at, 'YYYY-MM')`,
        label: Prisma.sql`to_char(c.created_at, 'YYYY-MM')`,
      };
    default:
      return { key: Prisma.sql`'all'`, label: Prisma.sql`'all'` };
  }
}

export function buildCustomersQuery(
  orgId: string,
  dto: DynamicReportQueryDto,
): Prisma.Sql {
  const group = customerGroup(dto.groupBy);
  const filters = filtersSql('customers', dto.filters);
  const dates = dateRangeSql(Prisma.sql`s.date`, dto.dateFrom, dto.dateTo);
  return Prisma.sql`
    WITH sales_agg AS (
      SELECT
        s.id_customer,
        COUNT(*)::int AS sales_count,
        COALESCE(SUM(s.amount_usd), 0) AS revenue_usd,
        COALESCE(SUM(s.amount), 0) AS revenue_ves
      FROM sales s
      WHERE s.organization_id = ${orgId}::uuid
        AND s.deleted_at IS NULL
        AND (s.status IS NULL OR s.status IN ('DRAFT', 'ISSUED'))
        ${dates}
      GROUP BY s.id_customer
    ),
    ar_agg AS (
      SELECT
        s2.id_customer,
        SUM(COALESCE(ar.amount_usd, 0) - CASE WHEN COALESCE(ar.amount, 0) = 0 THEN 0 ELSE COALESCE(ar.credit, 0) * COALESCE(ar.amount_usd, 0) / NULLIF(ar.amount, 0) END) AS balance_usd,
        SUM(COALESCE(ar.amount, 0) - COALESCE(ar.credit, 0)) AS balance_ves
      FROM accounts_receivable ar
      JOIN sales s2 ON s2.id = ar.id_sale
      WHERE ar.organization_id = ${orgId}::uuid
        AND ar.deleted_at IS NULL
      GROUP BY s2.id_customer
    )
    SELECT
      ${group.key} AS group_key,
      ${group.label} AS group_label,
      COALESCE(SUM(sa.sales_count), 0)::int AS count,
      COALESCE(SUM(sa.revenue_usd), 0) AS revenue_usd,
      COALESCE(SUM(sa.revenue_ves), 0) AS revenue_ves,
      COALESCE(SUM(ar.balance_usd), 0) AS balance_usd,
      COALESCE(SUM(ar.balance_ves), 0) AS balance_ves
    FROM customers c
    LEFT JOIN sales_agg sa ON sa.id_customer = c.id
    LEFT JOIN ar_agg ar ON ar.id_customer = c.id
    WHERE c.organization_id = ${orgId}::uuid
      AND c.deleted_at IS NULL
      ${filters}
    GROUP BY 1, 2
    ORDER BY revenue_usd DESC
    LIMIT ${ROW_LIMIT}
  `;
}

export function buildDynamicQuery(
  orgId: string,
  dto: DynamicReportQueryDto,
): Prisma.Sql {
  switch (dto.source) {
    case 'sales':
      return buildSalesQuery(orgId, dto);
    case 'inventory':
      return buildInventoryQuery(orgId, dto);
    case 'purchase_orders':
      return buildPurchaseOrdersQuery(orgId, dto);
    case 'receivables':
      return buildReceivablesQuery(orgId, dto);
    case 'payables':
      return buildPayablesQuery(orgId, dto);
    case 'cash_registers':
      return buildCashRegistersQuery(orgId, dto);
    case 'customers':
      return buildCustomersQuery(orgId, dto);
  }
}

function rowMetric(row: RawRow, metric: DynamicMetric): number | MoneyValue {
  const count = asNumber(row.count);
  const revenue = money(row.revenue_usd, row.revenue_ves);
  const cost = money(row.cost_usd, row.cost_ves);
  switch (metric) {
    case 'count':
      return count;
    case 'units':
      return asNumber(row.units);
    case 'revenue':
      return revenue;
    case 'cost':
      return cost;
    case 'tax':
      return money(row.tax_usd, row.tax_ves);
    case 'discounts':
      return money(row.discounts_usd, row.discounts_ves);
    case 'withholding':
      return money(row.withholding_usd, row.withholding_ves);
    case 'balance':
      return money(row.balance_usd, row.balance_ves);
    case 'inventory_value':
      return money(row.inventory_value_usd, row.inventory_value_ves);
    case 'avg_ticket':
      return {
        usd: count > 0 ? round2(revenue.usd / count) : 0,
        ves: count > 0 ? round2(revenue.ves / count) : 0,
      };
    case 'margin': {
      if (revenue.usd <= 0) return 0;
      return round2(((revenue.usd - cost.usd) / revenue.usd) * 100);
    }
  }
}

function numericOf(value: number | MoneyValue): number {
  return typeof value === 'number' ? value : value.usd;
}

function addMetric(
  acc: Record<string, number | MoneyValue>,
  metric: DynamicMetric,
  value: number | MoneyValue,
): void {
  const current = acc[metric];
  if (typeof value === 'number') {
    acc[metric] = asNumber(current) + value;
    return;
  }
  const prev =
    current && typeof current !== 'number' ? current : { usd: 0, ves: 0 };
  acc[metric] = {
    usd: round2(prev.usd + value.usd),
    ves: round2(prev.ves + value.ves),
  };
}

function shareBase(totals: Record<string, number | MoneyValue>): number {
  const revenue = totals.revenue;
  if (revenue && typeof revenue !== 'number') return revenue.usd;
  const balance = totals.balance;
  if (balance && typeof balance !== 'number') return Math.abs(balance.usd);
  const inventory = totals.inventory_value;
  if (inventory && typeof inventory !== 'number') return inventory.usd;
  return asNumber(totals.count);
}

function shareOf(
  row: DynamicReportRow,
  totals: Record<string, number | MoneyValue>,
): number {
  const base = shareBase(totals);
  if (base <= 0) return 0;
  const revenue = row.values.revenue;
  if (revenue && typeof revenue !== 'number') {
    return round2((revenue.usd / base) * 100);
  }
  const balance = row.values.balance;
  if (balance && typeof balance !== 'number') {
    return round2((Math.abs(balance.usd) / base) * 100);
  }
  const inventory = row.values.inventory_value;
  if (inventory && typeof inventory !== 'number') {
    return round2((inventory.usd / base) * 100);
  }
  return round2((asNumber(row.values.count) / base) * 100);
}

function deltaPct(
  current: number | MoneyValue,
  previous: number | MoneyValue | undefined,
): number | null {
  if (previous === undefined) return null;
  const a = numericOf(current);
  const b = numericOf(previous);
  if (b === 0) return a === 0 ? 0 : 100;
  return round2(((a - b) / Math.abs(b)) * 100);
}

function materialize(
  rawRows: RawRow[],
  metrics: DynamicMetric[],
): {
  rows: DynamicReportRow[];
  totals: Record<string, number | MoneyValue>;
} {
  const allMetrics: DynamicMetric[] = Array.from(
    new Set<DynamicMetric>([
      ...metrics,
      'count',
      'revenue',
      'units',
      'cost',
      'margin',
      'avg_ticket',
      'tax',
      'discounts',
      'withholding',
      'balance',
      'inventory_value',
    ]),
  );
  const totals: Record<string, number | MoneyValue> = {};
  const rows: DynamicReportRow[] = rawRows.map((raw) => {
    const values: Record<string, number | MoneyValue> = {};
    for (const metric of allMetrics) {
      values[metric] = rowMetric(raw, metric);
    }
    return {
      key: raw.group_key ?? 'none',
      label: raw.group_label ?? '—',
      values,
      share: 0,
    };
  });

  for (const row of rows) {
    for (const metric of allMetrics) {
      if (metric === 'margin' || metric === 'avg_ticket') continue;
      addMetric(totals, metric, row.values[metric] ?? 0);
    }
  }

  const revenue = totals.revenue;
  const cost = totals.cost;
  const count = asNumber(totals.count);
  if (
    revenue &&
    typeof revenue !== 'number' &&
    cost &&
    typeof cost !== 'number'
  ) {
    totals.margin =
      revenue.usd > 0
        ? round2(((revenue.usd - cost.usd) / revenue.usd) * 100)
        : 0;
    totals.profit = {
      usd: round2(revenue.usd - cost.usd),
      ves: round2(revenue.ves - cost.ves),
    };
  } else {
    totals.margin = 0;
    totals.profit = { usd: 0, ves: 0 };
  }
  if (revenue && typeof revenue !== 'number') {
    totals.avg_ticket = {
      usd: count > 0 ? round2(revenue.usd / count) : 0,
      ves: count > 0 ? round2(revenue.ves / count) : 0,
    };
  }

  for (const row of rows) {
    row.share = shareOf(row, totals);
  }

  return { rows, totals };
}

async function runQuery(
  prisma: PrismaService,
  sql: Prisma.Sql,
): Promise<RawRow[]> {
  return prisma.$queryRaw<RawRow[]>(sql);
}

export async function executeDynamicQuery(
  prisma: PrismaService,
  orgId: string,
  dto: DynamicReportQueryDto,
): Promise<DynamicReportResult> {
  validateDynamicQuery(dto);
  const sql = buildDynamicQuery(orgId, dto);
  const rawRows = await runQuery(prisma, sql);
  const { rows, totals } = materialize(rawRows, dto.metrics);

  let compare: DynamicReportResult['compare'] = null;
  let previousTotals: Record<string, number | MoneyValue> | null = null;
  if (dto.compare) {
    const prev = previousPeriod(dto.dateFrom, dto.dateTo);
    if (prev) {
      const prevDto = {
        ...dto,
        dateFrom: prev.dateFrom,
        dateTo: prev.dateTo,
        compare: false,
      };
      const prevRaw = await runQuery(prisma, buildDynamicQuery(orgId, prevDto));
      previousTotals = materialize(prevRaw, dto.metrics).totals;
      compare = {
        dateFrom: prev.dateFrom,
        dateTo: prev.dateTo,
        totals: previousTotals,
      };
    }
  }

  const catalog = getSourceCatalog(dto.source);
  const kpis: DynamicKpi[] = catalog.kpiMetrics.slice(0, 4).map((metric) => {
    const value =
      metric === 'avg_ticket'
        ? (totals.avg_ticket ?? { usd: 0, ves: 0 })
        : (totals[metric] ?? (isMoneyMetric(metric) ? { usd: 0, ves: 0 } : 0));
    const previous = previousTotals
      ? metric === 'avg_ticket'
        ? previousTotals.avg_ticket
        : previousTotals[metric]
      : undefined;
    return {
      key: metric,
      value,
      previous,
      deltaPct: deltaPct(value, previous),
    };
  });

  return {
    source: dto.source,
    groupBy: dto.groupBy,
    metrics: dto.metrics,
    rows,
    totals,
    kpis,
    groupCount: rows.length,
    compare,
    generatedAt: new Date().toISOString(),
  };
}

export function sqlFingerprint(sql: Prisma.Sql): {
  text: string;
  values: unknown[];
} {
  return { text: sql.strings.join('?'), values: [...sql.values] };
}
