'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Download,
  FileText,
  Pencil,
  Plus,
  Save,
  Share2,
  Sparkles,
  Star,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { Input } from '@/components/ui/input';
import { SlideForm } from '@/components/ui/slide-form';
import { FloatingPortal, useAnchoredMenuStyle } from '@/components/ui/floating-portal';
import { FLOATING_LAYER_CLASS } from '@/lib/overlay';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { toastUserFacingApiError } from '@/lib/api/user-facing-api-error';
import { downloadCsv, printPdf } from '@/features/finances/lib/export';
import { exchangeRateService } from '@/features/exchange-rates/services/exchange-rate.service';
import {
  useDeleteReport,
  useDynamicReport,
  useSaveReport,
  useSavedReports,
} from '../hooks/use-reports';
import type {
  DatePreset,
  DynamicReportConfig,
  ReportCurrency,
  SavedReport,
} from '../models/dynamic-report.model';
import {
  configsEqual,
  defaultReportConfig,
  formatDisplayDate,
  groupByLabelKey,
  metricLabelKey,
  rangeForPreset,
  sourceLabelKey,
} from '../lib/dynamic-report-catalog';
import {
  counterpartMoney,
  formatMetricValue,
  formatNumber,
  isMoneyValue,
} from '../lib/format-report-value';
import { DynamicReportChart } from './dynamic-report-chart';
import { DynamicReportTable } from './dynamic-report-table';
import { ReportBuilderPanel } from './report-builder-panel';
import { ReportsTemplatesPanel } from './reports-templates-panel';
import { getReportTypeLabel } from '../lib/report-labels';
import { useReports } from '../hooks/use-reports';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { ReportsFixedPage } from './reports-fixed-page';
import { formatReportPeriod } from '../lib/format-report-date';

const PRESETS: DatePreset[] = ['today', 'thisMonth', 'lastMonth', 'thisYear'];

function useFixedReportPanelWidth() {
  const [width, setWidth] = useState(720);

  useEffect(() => {
    const update = () => {
      const viewport = window.innerWidth;
      if (viewport >= 1280) setWidth(Math.min(1024, viewport - 64));
      else if (viewport >= 1024) setWidth(Math.min(920, viewport - 48));
      else if (viewport >= 768) setWidth(Math.min(800, viewport - 32));
      else setWidth(720);
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return width;
}

export function ReportsPage() {
  const canUseDynamic = usePlanLevel('profesional');
  if (!canUseDynamic) {
    return <ReportsFixedPage />;
  }
  return <DynamicReportsPage />;
}

function DynamicReportsPage() {
  const { t, tp } = useI18n();
  const initial = useMemo(() => defaultReportConfig(t('reports.builder.defaultTitle')), [t]);
  const [draft, setDraft] = useState<DynamicReportConfig>(initial);
  const [applied, setApplied] = useState<DynamicReportConfig>(initial);
  const [savedSnapshot, setSavedSnapshot] = useState<DynamicReportConfig>(initial);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(true);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [templatesMenuOpen, setTemplatesMenuOpen] = useState(false);
  const templatesMenuRef = useRef<HTMLDivElement>(null);
  const templatesMenuStyle = useAnchoredMenuStyle(templatesMenuRef, templatesMenuOpen, {
    align: 'end',
    matchWidth: false,
  });
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [templateType, setTemplateType] = useState<string | undefined>(undefined);
  const [reportToDelete, setReportToDelete] = useState<string | null>(null);
  const [bcvRate, setBcvRate] = useState(0);
  const templatePanelWidth = useFixedReportPanelWidth();

  const query = useDynamicReport(applied);
  const savedQuery = useSavedReports();
  const saveMutation = useSaveReport();
  const generatedQuery = useReports({ limit: 100 });
  const deleteMutation = useDeleteReport();

  useEffect(() => {
    if (!templatesOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTemplatesOpen(false);
        setSelectedTemplateId(null);
        setTemplateType(undefined);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [templatesOpen]);

  useEffect(() => {
    exchangeRateService
      .getLatest()
      .then((day) => setBcvRate(day?.rateBcvUsd ?? 0))
      .catch(() => setBcvRate(0));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setApplied(draft), 280);
    return () => window.clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raw = new URLSearchParams(window.location.search).get('config');
    if (!raw) return;
    try {
      const parsed = JSON.parse(decodeURIComponent(raw)) as DynamicReportConfig;
      if (parsed?.source && parsed?.groupBy && Array.isArray(parsed.metrics)) {
        setDraft(parsed);
        setApplied(parsed);
      }
    } catch {
      sileo.error({ description: t('reports.error.load') });
    }
  }, [t]);

  const unsaved = !configsEqual(
    { ...draft, title: draft.title },
    { ...savedSnapshot, title: savedSnapshot.title },
  );

  const applyPreset = (preset: DatePreset) => {
    const range = rangeForPreset(preset);
    setDraft((prev) => ({
      ...prev,
      datePreset: preset,
      dateFrom: range.from,
      dateTo: range.to,
    }));
  };

  const loadSaved = (report: SavedReport) => {
    const config = { ...defaultReportConfig(report.name), ...report.config, title: report.name };
    setDraft(config);
    setApplied(config);
    setSavedSnapshot(config);
    setSavedId(report.id);
  };

  const newReport = () => {
    const next = defaultReportConfig(t('reports.builder.untitled'));
    setDraft(next);
    setApplied(next);
    setSavedSnapshot(next);
    setSavedId(null);
  };

  const handleSave = async () => {
    if (saveMutation.isPending) return;
    try {
      const name = draft.title.trim() || t('reports.builder.untitled');
      const existingId =
        savedId ??
        (savedQuery.data?.data ?? []).find((report) => report.name === name)?.id;
      const saved = await saveMutation.mutateAsync({
        id: existingId,
        name,
        config: draft,
      });
      const nextId =
        saved && typeof saved === 'object' && 'id' in saved
          ? String((saved as { id: string }).id)
          : savedId;
      if (nextId) setSavedId(nextId);
      setSavedSnapshot(draft);
      sileo.success({ description: t('reports.builder.savedToast') });
    } catch (err) {
      toastUserFacingApiError(err, t('reports.error.save'));
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/reports?config=${encodeURIComponent(JSON.stringify(draft))}`;
    try {
      await navigator.clipboard.writeText(url);
      sileo.success({ description: t('reports.builder.shared') });
    } catch {
      sileo.error({ description: t('reports.error.share') });
    }
  };

  const handleCsv = () => {
    const result = query.data;
    if (!result) return;
    const columns = [
      { key: 'label', label: t(groupByLabelKey(applied.groupBy)) },
      ...applied.metrics.map((metric) => ({ key: metric, label: t(metricLabelKey(metric)) })),
      { key: 'share', label: t('reports.builder.share') },
    ];
    const rows = result.rows.map((row) => {
      const mapped: Record<string, string | number> = { label: row.label, share: row.share };
      for (const metric of applied.metrics) {
        mapped[metric] = formatMetricValue(metric, row.values[metric], applied.currency, bcvRate);
      }
      return mapped;
    });
    downloadCsv(columns, rows, `${draft.title || 'reporte'}.csv`);
  };

  const handleDeleteTemplate = async () => {
    if (!reportToDelete) return;
    try {
      await deleteMutation.mutateAsync(reportToDelete);
      sileo.success({ description: t('reports.deleted') });
    } catch (err) {
      toastUserFacingApiError(err, t('reports.error.delete'));
    }
    setReportToDelete(null);
    if (selectedTemplateId === reportToDelete) setSelectedTemplateId(null);
  };

  const result = query.data;
  const selectedTemplate = (generatedQuery.data?.data ?? []).find((r) => r.id === selectedTemplateId);

  return (
    <SlideForm
      open={templatesOpen}
      title={
        selectedTemplate
          ? getReportTypeLabel(selectedTemplate.type, t)
          : t('reports.builder.templates')
      }
      onClose={() => {
        setTemplatesOpen(false);
        setSelectedTemplateId(null);
        setTemplateType(undefined);
      }}
      panelWidth={templatePanelWidth}
      panel={
        <ReportsTemplatesPanel
          key={templateType ?? 'templates'}
          selectedReportId={selectedTemplateId}
          initialType={templateType}
          onSelectReport={setSelectedTemplateId}
          onDeleteReport={setReportToDelete}
        />
      }
    >
      <div id="report-document" className="flex min-h-[calc(100vh-8rem)] flex-col gap-3 pb-4 print:block">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              {editingTitle ? (
                <Input
                  autoFocus
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  onBlur={() => setEditingTitle(false)}
                  className="h-8 w-[260px] text-[20px] font-bold"
                />
              ) : (
                <button
                  type="button"
                  className="text-[20px] font-bold tracking-[-0.3px]"
                  onClick={() => setEditingTitle(true)}
                >
                  {draft.title}
                </button>
              )}
              <button
                type="button"
                className="text-[#7d8b99]"
                onClick={() => setEditingTitle(true)}
                aria-label={t('reports.builder.editTitle')}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <span
                className={`inline-flex h-5 items-center gap-1 rounded-full px-2 text-[11px] font-semibold ${
                  unsaved ? 'bg-[#fcd34d]/15 text-[#fcd34d]' : 'bg-primary/15 text-primary'
                }`}
              >
                <Star className="h-2.5 w-2.5" />
                {unsaved ? t('reports.builder.unsaved') : t('reports.builder.saved')}
              </span>
            </div>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              {tp('reports.builder.subtitle', {
                source: t(sourceLabelKey(applied.source)),
                groupBy: t(groupByLabelKey(applied.groupBy)),
                count: String(result?.groupCount ?? 0),
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleShare} className="inline-flex h-[26px] items-center gap-1.5 rounded-[7px] border border-border bg-muted px-2 text-[11.5px] font-semibold">
              <Share2 className="h-3.5 w-3.5" />
              {t('reports.builder.shareAction')}
            </button>
            <button type="button" onClick={handleCsv} className="inline-flex h-[26px] items-center gap-1.5 rounded-[7px] border border-border bg-muted px-2 text-[11.5px] font-semibold">
              <Download className="h-3.5 w-3.5" />
              {t('reports.builder.csv')}
            </button>
            <button type="button" onClick={printPdf} className="inline-flex h-[26px] items-center gap-1.5 rounded-[7px] border border-border bg-muted px-2 text-[11.5px] font-semibold">
              <FileText className="h-3.5 w-3.5" />
              {t('reports.builder.pdf')}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex h-[26px] items-center gap-1.5 rounded-[7px] bg-primary px-2 text-[11.5px] font-semibold text-primary-foreground"
            >
              <Save className="h-3.5 w-3.5" />
              {t('reports.builder.save')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.6px] text-muted-foreground">
            {t('reports.builder.savedList')}
          </span>
          {(savedQuery.data?.data ?? []).map((report) => (
            <button
              key={report.id}
              type="button"
              onClick={() => loadSaved(report)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] ${
                savedId === report.id
                  ? 'border-primary/50 bg-primary/10 font-semibold text-primary'
                  : 'border-border bg-card text-[#a9b6c2]'
              }`}
            >
              <Star className="h-3.5 w-3.5" />
              {report.name}
            </button>
          ))}
          <button
            type="button"
            onClick={newReport}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-border px-3 text-[12.5px] text-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('reports.builder.newReport')}
          </button>
          <div ref={templatesMenuRef} className="relative ml-auto">
            <button
              type="button"
              onClick={() => setTemplatesMenuOpen((open) => !open)}
              className="inline-flex h-[30px] items-center gap-1.5 rounded-lg border border-dashed border-border px-3 text-[12.5px]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t('reports.builder.templatesCount')}
            </button>
            {templatesMenuOpen && (
              <FloatingPortal>
              <div
                style={templatesMenuStyle}
                className={`${FLOATING_LAYER_CLASS} w-64 rounded-lg border border-border bg-card p-1 shadow-lg`}
              >
                {[
                  'sales_summary',
                  'sales_by_customer',
                  'sales_by_product',
                  'inventory_status',
                  'stock_movements',
                  'purchases_by_batch',
                  'fiscal_iva',
                  'fiscal_withholding',
                  'fiscal_sales_withholding',
                  'fiscal_sales_book',
                  'fiscal_purchases_book',
                  'fiscal_igtf_summary',
                  'financial_ar',
                  'financial_ap',
                ].map((type) => (
                  <button
                    key={type}
                    type="button"
                    className="w-full rounded-md px-2 py-1.5 text-left text-[12.5px] hover:bg-muted"
                    onClick={() => {
                      setTemplatesMenuOpen(false);
                      setTemplateType(type);
                      setTemplatesOpen(true);
                    }}
                  >
                    {getReportTypeLabel(type, t)}
                  </button>
                ))}
              </div>
              </FloatingPortal>
            )}
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-border bg-[#10141a] p-0.5">
                {PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`rounded-md px-2.5 py-1 text-[12px] ${
                      draft.datePreset === preset
                        ? 'bg-muted font-semibold text-foreground'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {t(`reports.presets.${preset}`)}
                  </button>
                ))}
              </div>
              <label className="inline-flex h-[30px] items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-[12.5px]">
                <Calendar className="h-3.5 w-3.5" />
                <Input
                  type="date"
                  aria-label={t('reports.params.dateFrom')}
                  value={draft.dateFrom}
                  onChange={(e) =>
                    setDraft({ ...draft, dateFrom: e.target.value, datePreset: 'custom' })
                  }
                  className="h-7 w-[128px] border-0 bg-transparent px-0 text-[12px] shadow-none"
                />
                <span>–</span>
                <Input
                  type="date"
                  aria-label={t('reports.params.dateTo')}
                  value={draft.dateTo}
                  onChange={(e) =>
                    setDraft({ ...draft, dateTo: e.target.value, datePreset: 'custom' })
                  }
                  className="h-7 w-[128px] border-0 bg-transparent px-0 text-[12px] shadow-none"
                />
              </label>
              <button
                type="button"
                onClick={() => setDraft({ ...draft, compare: !draft.compare })}
                className={`inline-flex h-[30px] items-center rounded-lg border px-2.5 text-[12.5px] ${
                  draft.compare ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border bg-card'
                }`}
              >
                {t('reports.builder.compare')}
              </button>
              <div className="ml-auto inline-flex rounded-lg border border-border bg-[#10141a] p-0.5">
                {(['USD', 'VES'] as ReportCurrency[]).map((currency) => (
                  <button
                    key={currency}
                    type="button"
                    onClick={() => setDraft({ ...draft, currency })}
                    className={`rounded-md px-2.5 py-1 text-[12px] ${
                      draft.currency === currency
                        ? 'bg-muted font-semibold'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {currency === 'USD' ? t('reports.builder.usd') : t('reports.builder.ves')}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="rounded-lg border border-border px-2 py-1 text-[12px] lg:hidden"
                onClick={() => setBuilderOpen((open) => !open)}
              >
                {t('reports.builder.title')}
              </button>
            </div>

            {query.isLoading ? (
              <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-[78px] rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
                {(result?.kpis ?? []).slice(0, 4).map((kpi) => (
                  <div key={`${applied.source}-${kpi.key}`} className="rounded-xl border border-border bg-card px-3.5 py-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.6px] text-muted-foreground">
                      {t(metricLabelKey(kpi.key))}
                    </div>
                    <div
                      className={`mt-1 text-[20px] font-bold tabular-nums tracking-[-0.3px] ${
                        kpi.key === 'margin' ? 'text-primary' : ''
                      }`}
                    >
                      {formatMetricValue(kpi.key, kpi.value, draft.currency, bcvRate)}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1 text-[11px] text-muted-foreground">
                      {applied.compare && kpi.deltaPct !== null && (
                        <span className={kpi.deltaPct >= 0 ? 'font-semibold text-primary' : 'font-semibold text-[#fca5a5]'}>
                          {kpi.deltaPct >= 0 ? '▲' : '▼'} {formatNumber(Math.abs(kpi.deltaPct), 1)}%
                        </span>
                      )}
                      {isMoneyValue(kpi.value) && (
                        <span className="tabular-nums">
                          {counterpartMoney(kpi.value, draft.currency, bcvRate)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {query.isError && (
              <p className="text-sm text-destructive">{t('reports.error.load')}</p>
            )}

            <DynamicReportChart
              rows={result?.rows ?? []}
              visualization={applied.visualization}
              currency={draft.currency}
              bcvRate={bcvRate}
              title={tp('reports.builder.chartTitle', {
                metric: t(metricLabelKey(applied.metrics[0] ?? 'revenue')),
                groupBy: t(groupByLabelKey(applied.groupBy)),
              })}
            />

            <DynamicReportTable
              result={result}
              metrics={applied.metrics}
              groupBy={applied.groupBy}
              currency={draft.currency}
              bcvRate={bcvRate}
              period={formatReportPeriod(applied.dateFrom, applied.dateTo)}
            />
            <p className="sr-only">
              {formatDisplayDate(applied.dateFrom)} {formatDisplayDate(applied.dateTo)}
            </p>
          </div>

          {builderOpen && (
            <ReportBuilderPanel
              draft={draft}
              onChange={setDraft}
              onReset={() => {
                const next = defaultReportConfig(draft.title);
                setDraft(next);
              }}
              onApply={() => setApplied(draft)}
            />
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!reportToDelete}
        title={t('reports.deleteConfirm')}
        message={t('reports.deleteConfirmDesc')}
        onConfirm={handleDeleteTemplate}
        onCancel={() => setReportToDelete(null)}
        loading={deleteMutation.isPending}
      />
    </SlideForm>
  );
}
