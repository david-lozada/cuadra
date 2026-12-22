'use client';

import { useRef } from 'react';
import { Check, Filter, Plus, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import {
  DYNAMIC_SOURCES,
  type DynamicFilter,
  type DynamicGroupBy,
  type DynamicMetric,
  type DynamicOperator,
  type DynamicReportConfig,
  type DynamicSource,
  type DynamicVisualization,
} from '../models/dynamic-report.model';
import {
  SOURCE_UI_CATALOG,
  adaptConfigToSource,
  defaultReportConfig,
  formatDisplayDate,
  groupByLabelKey,
  metricLabelKey,
  sourceLabelKey,
} from '../lib/dynamic-report-catalog';

interface ReportBuilderPanelProps {
  draft: DynamicReportConfig;
  onChange: (next: DynamicReportConfig) => void;
  onReset: () => void;
  onApply: () => void;
  collapsed?: boolean;
}

const SOURCE_ICONS: Record<DynamicSource, string> = {
  sales: '🧾',
  inventory: '🏪',
  purchase_orders: '🛒',
  receivables: '💳',
  payables: '👛',
  cash_registers: '💵',
  customers: '👥',
};

export function ReportBuilderPanel({
  draft,
  onChange,
  onReset,
  onApply,
}: ReportBuilderPanelProps) {
  const { t, tp } = useI18n();
  const catalog = SOURCE_UI_CATALOG[draft.source];
  const sourceCache = useRef<Partial<Record<DynamicSource, DynamicReportConfig>>>({});

  const setSource = (source: DynamicSource) => {
    sourceCache.current[draft.source] = draft;
    const cached = sourceCache.current[source];
    if (cached) {
      onChange({ ...cached, title: draft.title, currency: draft.currency, dateFrom: draft.dateFrom, dateTo: draft.dateTo, datePreset: draft.datePreset, compare: draft.compare });
      return;
    }
    const adapted = adaptConfigToSource(draft, source);
    const defaults = defaultReportConfig(draft.title);
    onChange({
      ...adapted,
      groupBy: SOURCE_UI_CATALOG[source].defaultGroupBy,
      metrics: [...SOURCE_UI_CATALOG[source].defaultMetrics],
      filters:
        adapted.filters.length > 0
          ? adapted.filters
          : source === 'sales'
            ? defaults.filters
            : [],
    });
  };

  const toggleMetric = (metric: DynamicMetric) => {
    const selected = draft.metrics.includes(metric);
    const metrics = selected
      ? draft.metrics.filter((item) => item !== metric)
      : [...draft.metrics, metric];
    if (metrics.length === 0) return;
    onChange({ ...draft, metrics });
  };

  const addFilter = () => {
    const field = catalog.filters[0];
    if (!field) return;
    const next: DynamicFilter = {
      field: field.key,
      operator: field.operators.includes('neq') ? 'neq' : field.operators[0],
      value: '',
    };
    onChange({ ...draft, filters: [...draft.filters, next] });
  };

  const updateFilter = (index: number, patch: Partial<DynamicFilter>) => {
    onChange({
      ...draft,
      filters: draft.filters.map((filter, i) => (i === index ? { ...filter, ...patch } : filter)),
    });
  };

  return (
    <aside className="flex w-full shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-card lg:w-[372px]">
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-2.5">
        <div className="grid h-7 w-7 place-items-center rounded-lg border border-border bg-muted text-primary">
          <Filter className="h-3.5 w-3.5" />
        </div>
        <div>
          <h2 className="text-[14.5px] font-bold">{t('reports.builder.title')}</h2>
          <div className="text-[11px] text-[#7d8b99]">{t('reports.builder.liveHint')}</div>
        </div>
        <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary">
          <i className="h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_0_3px_rgba(94,234,212,.18)]" />
          {t('reports.builder.live')}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-2.5">
        <section className="flex flex-col gap-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.6px] text-muted-foreground">
            <span className="mr-1.5 inline-grid h-4 w-4 place-items-center rounded-[5px] bg-muted text-[9.5px] font-bold">
              1
            </span>
            {t('reports.builder.source')}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {DYNAMIC_SOURCES.map((source) => {
              const active = draft.source === source;
              return (
                <button
                  key={source}
                  type="button"
                  onClick={() => setSource(source)}
                  className={`flex h-[30px] items-center gap-1 rounded-lg border px-1.5 text-[11px] font-medium ${
                    active
                      ? 'border-primary bg-primary/10 font-semibold text-primary'
                      : 'border-border bg-[#161b21] text-[#c9d4de]'
                  }`}
                >
                  <span className="text-[10px]">{SOURCE_ICONS[source]}</span>
                  <span className="leading-tight">{t(sourceLabelKey(source))}</span>
                  {active && <Check className="ml-auto h-3 w-3" />}
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-semibold uppercase tracking-[0.6px] text-muted-foreground">
              <span className="mr-1.5 inline-grid h-4 w-4 place-items-center rounded-[5px] bg-muted text-[9.5px] font-bold">
                2
              </span>
              {t('reports.builder.groupByTitle')}
            </div>
            <span className="text-[11px] text-[#7d8b99]">{t('reports.builder.oneDimension')}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {catalog.groupBy.map((groupBy) => (
              <button
                key={groupBy}
                type="button"
                onClick={() => onChange({ ...draft, groupBy: groupBy as DynamicGroupBy })}
                className={`h-[27px] rounded-full border px-2.5 text-[11.5px] font-medium ${
                  draft.groupBy === groupBy
                    ? 'border-primary bg-primary font-semibold text-primary-foreground'
                    : 'border-border bg-[#161b21] text-[#a9b6c2]'
                }`}
              >
                {t(groupByLabelKey(groupBy))}
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-semibold uppercase tracking-[0.6px] text-muted-foreground">
              <span className="mr-1.5 inline-grid h-4 w-4 place-items-center rounded-[5px] bg-muted text-[9.5px] font-bold">
                3
              </span>
              {t('reports.builder.metricsTitle')}
            </div>
            <span className="text-[11px] text-[#7d8b99]">
              {tp('reports.builder.metricsCount', {
                selected: String(draft.metrics.length),
                total: String(catalog.metrics.length),
              })}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {catalog.metrics.map((metric) => {
              const on = draft.metrics.includes(metric);
              return (
                <button
                  key={metric}
                  type="button"
                  onClick={() => toggleMetric(metric)}
                  className={`inline-flex h-[27px] items-center gap-1.5 rounded-[7px] border px-2 text-[11.5px] font-medium ${
                    on
                      ? 'border-primary/45 bg-primary/10 text-foreground'
                      : 'border-border bg-[#161b21] text-muted-foreground'
                  }`}
                >
                  <span
                    className={`grid h-3.5 w-3.5 place-items-center rounded-[4px] border ${
                      on ? 'border-primary bg-primary text-primary-foreground' : 'border-[#3a4652]'
                    }`}
                  >
                    {on && <Check className="h-2.5 w-2.5" />}
                  </span>
                  {t(metricLabelKey(metric))}
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-semibold uppercase tracking-[0.6px] text-muted-foreground">
              <span className="mr-1.5 inline-grid h-4 w-4 place-items-center rounded-[5px] bg-muted text-[9.5px] font-bold">
                4
              </span>
              {t('reports.builder.filtersTitle')}
            </div>
            <span className="text-[11px] text-[#7d8b99]">{t('reports.builder.matchAll')}</span>
          </div>
          {draft.filters.map((filter, index) => (
            <div
              key={`${filter.field}-${index}`}
              className="flex h-[29px] items-center gap-1.5 rounded-lg border border-border bg-background px-2 text-[12px]"
            >
              <select
                aria-label={t('reports.builder.filterField')}
                className="bg-transparent text-[#a9b6c2] outline-none"
                value={filter.field}
                onChange={(e) => {
                  const field = catalog.filters.find((item) => item.key === e.target.value);
                  updateFilter(index, {
                    field: e.target.value,
                    operator: field?.operators[0] ?? 'eq',
                  });
                }}
              >
                {catalog.filters.map((field) => (
                  <option key={field.key} value={field.key}>
                    {t(`reports.builder.fields.${field.key}`)}
                  </option>
                ))}
              </select>
              <select
                aria-label={t('reports.builder.filterOperator')}
                className="bg-transparent text-[11px] text-[#7d8b99] outline-none"
                value={filter.operator}
                onChange={(e) => updateFilter(index, { operator: e.target.value as DynamicOperator })}
              >
                {(catalog.filters.find((field) => field.key === filter.field)?.operators ?? ['eq']).map(
                  (operator) => (
                    <option key={operator} value={operator}>
                      {t(`reports.builder.operators.${operator}`)}
                    </option>
                  ),
                )}
              </select>
              <input
                aria-label={t('reports.builder.filterValue')}
                className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
                value={Array.isArray(filter.value) ? filter.value.join(',') : String(filter.value ?? '')}
                onChange={(e) => updateFilter(index, { value: e.target.value })}
              />
              <button
                type="button"
                className="text-[#6b7886]"
                onClick={() =>
                  onChange({ ...draft, filters: draft.filters.filter((_, i) => i !== index) })
                }
                aria-label={t('reports.builder.removeFilter')}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
          <div className="flex h-[29px] items-center gap-1.5 rounded-lg border border-border bg-background px-2 text-[12px]">
            <span className="text-[#a9b6c2]">{t('reports.builder.fields.date')}</span>
            <span className="text-[11px] text-[#7d8b99]">{t('reports.builder.operators.between')}</span>
            <span className="font-semibold tabular-nums">
              {formatDisplayDate(draft.dateFrom)} – {formatDisplayDate(draft.dateTo)}
            </span>
          </div>
          <button
            type="button"
            onClick={addFilter}
            className="flex h-[29px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#3a4652] text-[12px] font-semibold text-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('reports.builder.addFilter')}
          </button>
        </section>

        <section className="flex flex-col gap-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.6px] text-muted-foreground">
            <span className="mr-1.5 inline-grid h-4 w-4 place-items-center rounded-[5px] bg-muted text-[9.5px] font-bold">
              5
            </span>
            {t('reports.builder.visualization')}
          </div>
          <div className="grid grid-cols-4 gap-0.5 rounded-[9px] border border-border bg-[#10141a] p-[3px]">
            {(['table', 'bars', 'line', 'combined'] as DynamicVisualization[]).map((viz) => (
              <button
                key={viz}
                type="button"
                onClick={() => onChange({ ...draft, visualization: viz })}
                className={`flex h-[42px] flex-col items-center justify-center rounded-[7px] text-[11px] font-medium ${
                  draft.visualization === viz
                    ? 'bg-muted font-semibold text-primary shadow-[inset_0_0_0_1px_rgba(94,234,212,.35)]'
                    : 'text-muted-foreground'
                }`}
              >
                {t(`reports.builder.viz.${viz}`)}
              </button>
            ))}
          </div>
        </section>
      </div>

      <div className="flex items-center gap-2 border-t border-border bg-[#1a2027] px-4 py-2">
        <button
          type="button"
          onClick={onReset}
          className="h-8 flex-1 rounded-lg border border-border bg-muted text-[12.5px] font-semibold"
        >
          {t('reports.builder.reset')}
        </button>
        <button
          type="button"
          onClick={onApply}
          className="inline-flex h-8 flex-[1.4] items-center justify-center gap-1.5 rounded-lg bg-primary text-[12.5px] font-semibold text-primary-foreground"
        >
          <Check className="h-3.5 w-3.5" />
          {t('reports.builder.apply')}
        </button>
      </div>
    </aside>
  );
}
