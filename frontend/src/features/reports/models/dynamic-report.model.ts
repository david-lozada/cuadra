export const DYNAMIC_SOURCES = [
  'sales',
  'inventory',
  'purchase_orders',
  'receivables',
  'payables',
  'cash_registers',
  'customers',
] as const;

export type DynamicSource = (typeof DYNAMIC_SOURCES)[number];

export const DYNAMIC_GROUP_BY = [
  'day',
  'week',
  'month',
  'category',
  'payment_method',
  'customer',
  'supplier',
  'cashier',
  'product',
  'status',
] as const;

export type DynamicGroupBy = (typeof DYNAMIC_GROUP_BY)[number];

export const DYNAMIC_METRICS = [
  'revenue',
  'units',
  'count',
  'cost',
  'margin',
  'avg_ticket',
  'tax',
  'discounts',
  'withholding',
  'balance',
  'inventory_value',
] as const;

export type DynamicMetric = (typeof DYNAMIC_METRICS)[number];

export const DYNAMIC_OPERATORS = [
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'in',
  'contains',
  'between',
] as const;

export type DynamicOperator = (typeof DYNAMIC_OPERATORS)[number];

export type DynamicVisualization = 'table' | 'bars' | 'line' | 'combined';
export type ReportCurrency = 'USD' | 'VES';
export type DatePreset = 'today' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'custom';

export interface DynamicFilter {
  field: string;
  operator: DynamicOperator;
  value: unknown;
}

export interface DynamicReportConfig {
  title: string;
  source: DynamicSource;
  groupBy: DynamicGroupBy;
  metrics: DynamicMetric[];
  filters: DynamicFilter[];
  dateFrom: string;
  dateTo: string;
  datePreset: DatePreset;
  compare: boolean;
  visualization: DynamicVisualization;
  currency: ReportCurrency;
}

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
  key: string;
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

export interface SavedReport {
  id: string;
  name: string;
  config: DynamicReportConfig;
  createdAt: string;
  updatedAt: string;
}

export interface SavedReportListResponse {
  data: SavedReport[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface SourceUiCatalog {
  source: DynamicSource;
  groupBy: DynamicGroupBy[];
  metrics: DynamicMetric[];
  filters: { key: string; operators: DynamicOperator[] }[];
  defaultGroupBy: DynamicGroupBy;
  defaultMetrics: DynamicMetric[];
}
