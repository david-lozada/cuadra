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

export const DYNAMIC_VISUALIZATIONS = [
  'table',
  'bars',
  'line',
  'combined',
] as const;

export type DynamicVisualization = (typeof DYNAMIC_VISUALIZATIONS)[number];

export type FilterValueType = 'string' | 'number' | 'date' | 'enum';

export interface FilterFieldDef {
  key: string;
  valueType: FilterValueType;
  operators: readonly DynamicOperator[];
}

export interface SourceCatalog {
  source: DynamicSource;
  groupBy: readonly DynamicGroupBy[];
  metrics: readonly DynamicMetric[];
  filters: readonly FilterFieldDef[];
  defaultGroupBy: DynamicGroupBy;
  defaultMetrics: readonly DynamicMetric[];
  kpiMetrics: readonly DynamicMetric[];
}

const TEXT_OPS: readonly DynamicOperator[] = ['eq', 'neq', 'in', 'contains'];
const NUM_OPS: readonly DynamicOperator[] = [
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'between',
  'in',
];
const ENUM_OPS: readonly DynamicOperator[] = ['eq', 'neq', 'in'];
const DATE_OPS: readonly DynamicOperator[] = ['eq', 'gte', 'lte', 'between'];

export const SOURCE_CATALOG: Record<DynamicSource, SourceCatalog> = {
  sales: {
    source: 'sales',
    groupBy: [
      'day',
      'week',
      'month',
      'category',
      'payment_method',
      'customer',
      'cashier',
      'product',
      'status',
    ],
    metrics: [
      'revenue',
      'units',
      'count',
      'cost',
      'margin',
      'avg_ticket',
      'tax',
      'discounts',
      'withholding',
    ],
    filters: [
      { key: 'status', valueType: 'enum', operators: ENUM_OPS },
      { key: 'category', valueType: 'string', operators: TEXT_OPS },
      { key: 'payment_method', valueType: 'enum', operators: ENUM_OPS },
      { key: 'customer', valueType: 'string', operators: TEXT_OPS },
      { key: 'product', valueType: 'string', operators: TEXT_OPS },
      { key: 'cashier', valueType: 'string', operators: TEXT_OPS },
      { key: 'date', valueType: 'date', operators: DATE_OPS },
      { key: 'revenue', valueType: 'number', operators: NUM_OPS },
    ],
    defaultGroupBy: 'category',
    defaultMetrics: [
      'count',
      'units',
      'revenue',
      'cost',
      'margin',
      'avg_ticket',
      'tax',
    ],
    kpiMetrics: ['revenue', 'units', 'avg_ticket', 'margin'],
  },
  inventory: {
    source: 'inventory',
    groupBy: ['category', 'product', 'supplier', 'status'],
    metrics: ['units', 'count', 'cost', 'inventory_value', 'revenue'],
    filters: [
      { key: 'status', valueType: 'enum', operators: ENUM_OPS },
      { key: 'category', valueType: 'string', operators: TEXT_OPS },
      { key: 'product', valueType: 'string', operators: TEXT_OPS },
      { key: 'supplier', valueType: 'string', operators: TEXT_OPS },
      { key: 'units', valueType: 'number', operators: NUM_OPS },
    ],
    defaultGroupBy: 'category',
    defaultMetrics: ['count', 'units', 'cost', 'inventory_value'],
    kpiMetrics: ['inventory_value', 'units', 'count', 'cost'],
  },
  purchase_orders: {
    source: 'purchase_orders',
    groupBy: ['day', 'week', 'month', 'supplier', 'status', 'product'],
    metrics: ['revenue', 'units', 'count', 'tax', 'cost'],
    filters: [
      { key: 'status', valueType: 'enum', operators: ENUM_OPS },
      { key: 'supplier', valueType: 'string', operators: TEXT_OPS },
      { key: 'product', valueType: 'string', operators: TEXT_OPS },
      { key: 'date', valueType: 'date', operators: DATE_OPS },
      { key: 'revenue', valueType: 'number', operators: NUM_OPS },
    ],
    defaultGroupBy: 'supplier',
    defaultMetrics: ['count', 'units', 'revenue', 'tax', 'cost'],
    kpiMetrics: ['revenue', 'count', 'tax', 'units'],
  },
  receivables: {
    source: 'receivables',
    groupBy: ['day', 'week', 'month', 'customer', 'status'],
    metrics: ['balance', 'revenue', 'count'],
    filters: [
      { key: 'status', valueType: 'enum', operators: ENUM_OPS },
      { key: 'customer', valueType: 'string', operators: TEXT_OPS },
      { key: 'date', valueType: 'date', operators: DATE_OPS },
      { key: 'balance', valueType: 'number', operators: NUM_OPS },
    ],
    defaultGroupBy: 'customer',
    defaultMetrics: ['count', 'revenue', 'balance'],
    kpiMetrics: ['balance', 'revenue', 'count', 'avg_ticket'],
  },
  payables: {
    source: 'payables',
    groupBy: ['day', 'week', 'month', 'supplier', 'status'],
    metrics: ['balance', 'revenue', 'count'],
    filters: [
      { key: 'status', valueType: 'enum', operators: ENUM_OPS },
      { key: 'supplier', valueType: 'string', operators: TEXT_OPS },
      { key: 'date', valueType: 'date', operators: DATE_OPS },
      { key: 'balance', valueType: 'number', operators: NUM_OPS },
    ],
    defaultGroupBy: 'supplier',
    defaultMetrics: ['count', 'revenue', 'balance'],
    kpiMetrics: ['balance', 'revenue', 'count', 'avg_ticket'],
  },
  cash_registers: {
    source: 'cash_registers',
    groupBy: ['day', 'week', 'month', 'cashier', 'status'],
    metrics: ['revenue', 'count', 'units'],
    filters: [
      { key: 'status', valueType: 'enum', operators: ENUM_OPS },
      { key: 'cashier', valueType: 'string', operators: TEXT_OPS },
      { key: 'date', valueType: 'date', operators: DATE_OPS },
    ],
    defaultGroupBy: 'cashier',
    defaultMetrics: ['count', 'revenue', 'units'],
    kpiMetrics: ['revenue', 'count', 'units', 'avg_ticket'],
  },
  customers: {
    source: 'customers',
    groupBy: ['customer', 'status', 'day', 'month'],
    metrics: ['count', 'revenue', 'balance', 'avg_ticket'],
    filters: [
      { key: 'status', valueType: 'enum', operators: ENUM_OPS },
      { key: 'customer', valueType: 'string', operators: TEXT_OPS },
      { key: 'date', valueType: 'date', operators: DATE_OPS },
    ],
    defaultGroupBy: 'customer',
    defaultMetrics: ['count', 'revenue', 'avg_ticket', 'balance'],
    kpiMetrics: ['count', 'revenue', 'avg_ticket', 'balance'],
  },
};

export function isDynamicSource(value: unknown): value is DynamicSource {
  return (
    typeof value === 'string' &&
    (DYNAMIC_SOURCES as readonly string[]).includes(value)
  );
}

export function getSourceCatalog(source: DynamicSource): SourceCatalog {
  return SOURCE_CATALOG[source];
}

export function listCatalog() {
  return DYNAMIC_SOURCES.map((source) => SOURCE_CATALOG[source]);
}
