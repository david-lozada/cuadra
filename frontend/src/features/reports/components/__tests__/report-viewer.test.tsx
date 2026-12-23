import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ReportViewer } from '../report-viewer';
import type { GeneratedReport } from '../../models/report.model';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
    locale: 'es',
  }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({ currentOrg: { name: 'Cuadra Demo' } }),
}));

const generateMutate = vi.fn();

vi.mock('../../hooks/use-reports', () => ({
  useReport: vi.fn(),
  useGenerateReport: () => ({ mutateAsync: generateMutate, isPending: false }),
}));

import { useReport } from '../../hooks/use-reports';

const mockUseReport = vi.mocked(useReport);

function baseReport(overrides: Partial<GeneratedReport>): GeneratedReport {
  return {
    id: 'report-12345678',
    type: 'stock_movements',
    category: 'inventory',
    name: 'reports.types.stockMovements',
    parameters: { dateFrom: '2026-12-01', dateTo: '2026-12-22' },
    results: { rows: [] },
    status: 'ready',
    errorMessage: null,
    userName: 'Ana',
    generatedAt: '2026-12-22T12:00:00.000Z',
    createdAt: '2026-12-22T12:00:00.000Z',
    ...overrides,
  };
}

describe('ReportViewer empty states and dates', () => {
  it('shows ReportEmptyState and keeps the report header when rows are empty', () => {
    mockUseReport.mockReturnValue({
      data: baseReport({ type: 'sales_by_customer', results: { rows: [] } }),
      isLoading: false,
    } as unknown as ReturnType<typeof useReport>);

    render(<ReportViewer reportId="report-12345678" />);

    expect(screen.getByText('Cuadra Demo')).toBeInTheDocument();
    expect(screen.getByTestId('report-empty-state')).toBeInTheDocument();
    expect(screen.getByText('reports.resultsEmpty.description')).toBeInTheDocument();
    expect(screen.getByText('reports.fields.period: 01/12/2026 – 22/12/2026')).toBeInTheDocument();
    expect(screen.queryByText('reports.fields.totalCustomers')).not.toBeInTheDocument();
  });

  it('shows ReportEmptyState for purchases by batch with no groups', () => {
    mockUseReport.mockReturnValue({
      data: baseReport({ type: 'purchases_by_batch', results: { rows: [] } }),
      isLoading: false,
    } as unknown as ReturnType<typeof useReport>);

    render(<ReportViewer reportId="report-12345678" />);
    expect(screen.getByTestId('report-empty-state')).toBeInTheDocument();
  });

  it('formats stock movement ISO dates as dd/MM/yyyy', () => {
    mockUseReport.mockReturnValue({
      data: baseReport({
        results: {
          rows: [
            {
              date: '2026-12-22T00:00:00.000Z',
              product_name: 'Harina PAN',
              batch_code: 'L-1',
              type: 1,
              quantity: 4,
              balance_after: 10,
              observation: '',
            },
          ],
        },
      }),
      isLoading: false,
    } as unknown as ReturnType<typeof useReport>);

    render(<ReportViewer reportId="report-12345678" />);

    expect(screen.getByText('22/12/2026')).toBeInTheDocument();
    expect(screen.queryByText('2026-12-22T00:00:00.000Z')).not.toBeInTheDocument();
    expect(screen.getAllByText('reports.fields.movementEntry').length).toBeGreaterThan(0);
  });

  it('formats withholding and AR dates and shows aging badges', () => {
    mockUseReport.mockReturnValue({
      data: baseReport({
        type: 'financial_ar',
        name: 'reports.types.financialAr',
        results: {
          rows: [
            {
              customer_name: 'Cliente Uno',
              sale_code: 'V-1',
              issue_date: '2026-11-01T00:00:00.000Z',
              due_date: '2026-11-15',
              amount: 100,
              credit: 20,
              balance: 80,
              status: 0,
              aging_bucket: 'overdue',
            },
          ],
        },
      }),
      isLoading: false,
    } as unknown as ReturnType<typeof useReport>);

    render(<ReportViewer reportId="report-12345678" />);

    expect(screen.getByText('01/11/2026')).toBeInTheDocument();
    expect(screen.getByText('15/11/2026')).toBeInTheDocument();
    expect(screen.getAllByText('reports.fields.agingOverdue').length).toBeGreaterThan(0);
    expect(screen.getByText('reports.fields.statusOpen')).toBeInTheDocument();
  });

  it('formats fiscal withholding dates as dd/MM/yyyy', () => {
    mockUseReport.mockReturnValue({
      data: baseReport({
        type: 'fiscal_withholding',
        name: 'reports.types.fiscalWithholding',
        results: {
          rows: [
            {
              date: '2026-12-22T00:00:00.000Z',
              supplier_name: 'Proveedor',
              supplier_rif: 'J-1',
              type: 'IVA',
              percentage: 75,
              base_amount: 100,
              withheld_amount: 12,
              document_number: 'R-1',
              period: '2026-12',
            },
          ],
        },
      }),
      isLoading: false,
    } as unknown as ReturnType<typeof useReport>);

    render(<ReportViewer reportId="report-12345678" />);
    expect(screen.getByText('22/12/2026')).toBeInTheDocument();
    expect(screen.queryByText('2026-12-22')).not.toBeInTheDocument();
  });
});
