'use client';

import { createContext, useContext } from 'react';
import { BarChart3, Calendar } from 'lucide-react';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

interface ReportViewContextValue {
  period?: string;
}

export const ReportViewContext = createContext<ReportViewContextValue>({});

export function useReportView() {
  return useContext(ReportViewContext);
}

interface ReportEmptyStateProps {
  period?: string;
  className?: string;
}

export function ReportEmptyState({ period, className }: ReportEmptyStateProps) {
  const { t } = useI18n();
  const contextPeriod = useReportView().period;
  const activePeriod = period ?? contextPeriod;

  return (
    <div
      data-testid="report-empty-state"
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-border bg-card px-6 py-14 text-center',
        className,
      )}
    >
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
        <BarChart3 className="h-7 w-7 text-muted-foreground" aria-hidden />
      </div>
      <h3 className="mb-1 text-base font-semibold text-foreground">
        {t('reports.resultsEmpty.title')}
      </h3>
      <p className="max-w-sm text-sm text-muted-foreground">
        {t('reports.resultsEmpty.description')}
      </p>
      {activePeriod ? (
        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          <Calendar className="h-3.5 w-3.5" aria-hidden />
          {t('reports.fields.period')}: {activePeriod}
        </span>
      ) : null}
    </div>
  );
}
