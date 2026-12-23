import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DynamicReportTable } from '../dynamic-report-table';
import type { DynamicReportResult } from '../../models/dynamic-report.model';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
    locale: 'es',
  }),
}));

const emptyResult: DynamicReportResult = {
  source: 'sales',
  groupBy: 'category',
  metrics: ['revenue'],
  rows: [],
  totals: { revenue: { usd: 0, ves: 0 } },
  kpis: [],
  groupCount: 0,
  compare: null,
  generatedAt: '2026-12-22T00:00:00.000Z',
};

describe('DynamicReportTable', () => {
  it('shows ReportEmptyState when the result has no rows', () => {
    render(
      <DynamicReportTable
        result={emptyResult}
        metrics={['revenue']}
        groupBy="category"
        currency="VES"
        bcvRate={1}
        period="01/12/2026 – 22/12/2026"
      />,
    );

    expect(screen.getByTestId('report-empty-state')).toBeInTheDocument();
    expect(screen.getByText('reports.resultsEmpty.title')).toBeInTheDocument();
    expect(screen.queryByText('reports.builder.totalGroups')).not.toBeInTheDocument();
  });
});
