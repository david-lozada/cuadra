'use client';

import { useState } from 'react';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { ReportGenerator } from './report-generator';
import { ReportViewer } from './report-viewer';
import { ReportCard } from './report-card';
import { ReportsExportBar } from './reports-export-bar';
import { useReports } from '../hooks/use-reports';

const CATEGORIES = ['sales', 'inventory', 'fiscal', 'financial'] as const;

interface ReportsTemplatesPanelProps {
  selectedReportId: string | null;
  initialType?: string;
  onSelectReport: (id: string | null) => void;
  onDeleteReport: (id: string) => void;
}

export function ReportsTemplatesPanel({
  selectedReportId,
  initialType,
  onSelectReport,
  onDeleteReport,
}: ReportsTemplatesPanelProps) {
  const { t } = useI18n();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>(() => {
    if (initialType === 'inventory_status' || initialType === 'stock_movements' || initialType === 'purchases_by_batch') return 'inventory';
    if (
      initialType === 'fiscal_iva' ||
      initialType === 'fiscal_withholding' ||
      initialType === 'fiscal_sales_withholding' ||
      initialType === 'fiscal_sales_book' ||
      initialType === 'fiscal_purchases_book' ||
      initialType === 'fiscal_igtf_summary'
    ) return 'fiscal';
    if (initialType === 'financial_ar' || initialType === 'financial_ap') return 'financial';
    return 'sales';
  });
  const { data, refetch } = useReports({ limit: 100 });
  const reports = (data?.data ?? []).filter((report) => report.category === category);

  if (selectedReportId) {
    return (
      <div className="-m-1">
        <button
          type="button"
          className="mb-3 text-xs text-primary"
          onClick={() => onSelectReport(null)}
        >
          {t('reports.backToList')}
        </button>
        <ReportViewer reportId={selectedReportId} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <ReportsExportBar />
      <div className="flex flex-wrap gap-1">
        {CATEGORIES.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setCategory(key)}
            className={`rounded-md px-2.5 py-1 text-xs ${
              category === key ? 'bg-muted font-semibold' : 'text-muted-foreground'
            }`}
          >
            {t(`reports.categories.${key}`)}
          </button>
        ))}
      </div>
      <ReportGenerator
        category={category}
        initialType={initialType}
        onGenerated={(id) => {
          refetch();
          sileo.success({ description: t('reports.created') });
          if (id) onSelectReport(id);
        }}
      />
      <div className="space-y-2">
        {reports.map((report) => (
          <ReportCard
            key={report.id}
            report={report}
            selected={report.id === selectedReportId}
            onView={(id) => onSelectReport(id)}
            onDelete={onDeleteReport}
          />
        ))}
        {reports.length === 0 && (
          <p className="py-6 text-center text-xs text-muted-foreground">
            {t('reports.empty.description')}
          </p>
        )}
      </div>
    </div>
  );
}
