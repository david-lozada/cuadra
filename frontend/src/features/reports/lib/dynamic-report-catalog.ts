import type {
  DatePreset,
  DynamicGroupBy,
  DynamicMetric,
  DynamicOperator,
  DynamicReportConfig,
  DynamicSource,
  SourceUiCatalog,
} from '../models/dynamic-report.model';

const TEXT_OPS: DynamicOperator[] = ['eq', 'neq', 'in', 'contains'];
const NUM_OPS: DynamicOperator[] = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'between', 'in'];
const ENUM_OPS: DynamicOperator[] = ['eq', 'neq', 'in'];
const DATE_OPS: DynamicOperator[] = ['eq', 'gte', 'lte', 'between'];

export const SOURCE_UI_CATALOG: Record<DynamicSource, SourceUiCatalog> = {
  sales: {
    source: 'sales',
    groupBy: ['day', 'week', 'month', 'category', 'payment_method', 'customer', 'cashier', 'product', 'status'],
    metrics: ['revenue', 'units', 'count', 'cost', 'margin', 'avg_ticket', 'tax', 'discounts'],
    filters: [
      { key: 'status', operators: ENUM_OPS },
      { key: 'category', operators: TEXT_OPS },
      { key: 'payment_method', operators: ENUM_OPS },
      { key: 'customer', operators: TEXT_OPS },
      { key: 'product', operators: TEXT_OPS },
      { key: 'cashier', operators: TEXT_OPS },
      { key: 'date', operators: DATE_OPS },
      { key: 'revenue', operators: NUM_OPS },
    ],
    defaultGroupBy: 'category',
    defaultMetrics: ['count', 'units', 'revenue', 'cost', 'margin', 'avg_ticket', 'tax'],
  },
  inventory: {
    source: 'inventory',
    groupBy: ['category', 'product', 'supplier', 'status'],
    metrics: ['units', 'count', 'cost', 'inventory_value', 'revenue'],
    filters: [
      { key: 'status', operators: ENUM_OPS },
      { key: 'category', operators: TEXT_OPS },
      { key: 'product', operators: TEXT_OPS },
      { key: 'supplier', operators: TEXT_OPS },
      { key: 'units', operators: NUM_OPS },
    ],
    defaultGroupBy: 'category',
    defaultMetrics: ['count', 'units', 'cost', 'inventory_value'],
  },
  purchase_orders: {
    source: 'purchase_orders',
    groupBy: ['day', 'week', 'month', 'supplier', 'status', 'product'],
    metrics: ['revenue', 'units', 'count', 'tax', 'cost'],
    filters: [
      { key: 'status', operators: ENUM_OPS },
      { key: 'supplier', operators: TEXT_OPS },
      { key: 'product', operators: TEXT_OPS },
      { key: 'date', operators: DATE_OPS },
      { key: 'revenue', operators: NUM_OPS },
    ],
    defaultGroupBy: 'supplier',
    defaultMetrics: ['count', 'units', 'revenue', 'tax', 'cost'],
  },
  receivables: {
    source: 'receivables',
    groupBy: ['day', 'week', 'month', 'customer', 'status'],
    metrics: ['balance', 'revenue', 'count'],
    filters: [
      { key: 'status', operators: ENUM_OPS },
      { key: 'customer', operators: TEXT_OPS },
      { key: 'date', operators: DATE_OPS },
      { key: 'balance', operators: NUM_OPS },
    ],
    defaultGroupBy: 'customer',
    defaultMetrics: ['count', 'revenue', 'balance'],
  },
  payables: {
    source: 'payables',
    groupBy: ['day', 'week', 'month', 'supplier', 'status'],
    metrics: ['balance', 'revenue', 'count'],
    filters: [
      { key: 'status', operators: ENUM_OPS },
      { key: 'supplier', operators: TEXT_OPS },
      { key: 'date', operators: DATE_OPS },
      { key: 'balance', operators: NUM_OPS },
    ],
    defaultGroupBy: 'supplier',
    defaultMetrics: ['count', 'revenue', 'balance'],
  },
  cash_registers: {
    source: 'cash_registers',
    groupBy: ['day', 'week', 'month', 'cashier', 'status'],
    metrics: ['revenue', 'count', 'units'],
    filters: [
      { key: 'status', operators: ENUM_OPS },
      { key: 'cashier', operators: TEXT_OPS },
      { key: 'date', operators: DATE_OPS },
    ],
    defaultGroupBy: 'cashier',
    defaultMetrics: ['count', 'revenue', 'units'],
  },
  customers: {
    source: 'customers',
    groupBy: ['customer', 'status', 'day', 'month'],
    metrics: ['count', 'revenue', 'balance', 'avg_ticket'],
    filters: [
      { key: 'status', operators: ENUM_OPS },
      { key: 'customer', operators: TEXT_OPS },
      { key: 'date', operators: DATE_OPS },
    ],
    defaultGroupBy: 'customer',
    defaultMetrics: ['count', 'revenue', 'avg_ticket', 'balance'],
  },
};

export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function rangeForPreset(preset: DatePreset): { from: string; to: string } {
  const now = new Date();
  const today = isoDate(now);
  if (preset === 'today') return { from: today, to: today };
  if (preset === 'thisYear') return { from: `${now.getFullYear()}-01-01`, to: today };
  if (preset === 'lastMonth') {
    const last = new Date(now.getFullYear(), now.getMonth(), 0);
    const first = new Date(last.getFullYear(), last.getMonth(), 1);
    return { from: isoDate(first), to: isoDate(last) };
  }
  return {
    from: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`,
    to: today,
  };
}

export function defaultReportConfig(title: string): DynamicReportConfig {
  const range = rangeForPreset('thisMonth');
  const catalog = SOURCE_UI_CATALOG.sales;
  return {
    title,
    source: 'sales',
    groupBy: catalog.defaultGroupBy,
    metrics: [...catalog.defaultMetrics],
    filters: [
      { field: 'status', operator: 'neq', value: 'ANNULLED' },
      { field: 'category', operator: 'neq', value: 'Sin categoría' },
    ],
    dateFrom: range.from,
    dateTo: range.to,
    datePreset: 'thisMonth',
    compare: true,
    visualization: 'combined',
    currency: 'USD',
  };
}

export function adaptConfigToSource(
  config: DynamicReportConfig,
  source: DynamicSource,
): DynamicReportConfig {
  const catalog = SOURCE_UI_CATALOG[source];
  const groupBy = catalog.groupBy.includes(config.groupBy)
    ? config.groupBy
    : catalog.defaultGroupBy;
  const metrics = config.metrics.filter((metric) => catalog.metrics.includes(metric));
  return {
    ...config,
    source,
    groupBy,
    metrics: metrics.length > 0 ? metrics : [...catalog.defaultMetrics],
    filters: config.filters.filter((filter) =>
      catalog.filters.some((field) => field.key === filter.field),
    ),
  };
}

export function isMoneyMetric(metric: DynamicMetric | string): boolean {
  return [
    'revenue',
    'cost',
    'tax',
    'discounts',
    'balance',
    'inventory_value',
    'avg_ticket',
    'profit',
  ].includes(metric);
}

export function formatDisplayDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

export function configsEqual(a: DynamicReportConfig, b: DynamicReportConfig): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export const GROUP_DOT_COLORS = [
  '#5eead4',
  '#7dd3fc',
  '#a78bfa',
  '#fcd34d',
  '#f9a8d4',
  '#86efac',
  '#fdba74',
  '#93c5fd',
];

export function metricLabelKey(metric: DynamicMetric | string): string {
  return `reports.builder.metrics.${metric}`;
}

export function groupByLabelKey(groupBy: DynamicGroupBy): string {
  return `reports.builder.groupBy.${groupBy}`;
}

export function sourceLabelKey(source: DynamicSource): string {
  return `reports.builder.sources.${source}`;
}
