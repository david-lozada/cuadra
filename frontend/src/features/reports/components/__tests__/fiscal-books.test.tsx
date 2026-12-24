import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ReportGenerator } from '../report-generator';
import { ReportViewer } from '../report-viewer';
import { ReportsTemplatesPanel } from '../reports-templates-panel';
import type { GeneratedReport } from '../../models/report.model';
import { filterVisibleGroups } from '@/lib/nav/visible-navigation';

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

vi.mock('@/features/finances/hooks/use-finances-data', () => ({
  useFinancesData: () => ({ receivables: [], payables: [] }),
}));

vi.mock('../../hooks/use-reports', () => ({
  useReportTypes: () => ({
    data: [
      {
        type: 'fiscal_sales_book',
        category: 'fiscal',
        name: 'reports.types.fiscalSalesBook',
        description: 'reports.types.fiscalSalesBookDesc',
        parameters: [
          { key: 'dateFrom', label: 'reports.params.dateFrom', type: 'date', required: false },
          { key: 'dateTo', label: 'reports.params.dateTo', type: 'date', required: false },
        ],
      },
      {
        type: 'fiscal_purchases_book',
        category: 'fiscal',
        name: 'reports.types.fiscalPurchasesBook',
        description: 'reports.types.fiscalPurchasesBookDesc',
        parameters: [
          { key: 'dateFrom', label: 'reports.params.dateFrom', type: 'date', required: false },
          { key: 'dateTo', label: 'reports.params.dateTo', type: 'date', required: false },
        ],
      },
      {
        type: 'fiscal_igtf_summary',
        category: 'fiscal',
        name: 'reports.types.fiscalIgtfSummary',
        description: 'reports.types.fiscalIgtfSummaryDesc',
        parameters: [
          { key: 'dateFrom', label: 'reports.params.dateFrom', type: 'date', required: false },
          { key: 'dateTo', label: 'reports.params.dateTo', type: 'date', required: false },
        ],
      },
    ],
  }),
  useGenerateReport: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReports: () => ({ data: { data: [] }, refetch: vi.fn() }),
  useReport: vi.fn(),
  useDeleteReport: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import { useReport } from '../../hooks/use-reports';

const mockUseReport = vi.mocked(useReport);

function wrap(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>{ui}</TooltipProvider>
    </QueryClientProvider>,
  );
}

function baseReport(overrides: Partial<GeneratedReport>): GeneratedReport {
  return {
    id: 'report-12345678',
    type: 'fiscal_sales_book',
    category: 'fiscal',
    name: 'reports.types.fiscalSalesBook',
    parameters: { dateFrom: '2026-12-01', dateTo: '2026-12-15' },
    results: { rows: [] },
    status: 'ready',
    errorMessage: null,
    userName: 'Ana',
    generatedAt: '2026-12-15T12:00:00.000Z',
    createdAt: '2026-12-15T12:00:00.000Z',
    ...overrides,
  };
}

describe('Fiscal Venezuela reports catalog', () => {
  it('lists the three fiscal books in the generator', () => {
    wrap(<ReportGenerator category="fiscal" onGenerated={vi.fn()} />);
    expect(screen.getByText('reports.types.fiscalSalesBook')).toBeInTheDocument();
    expect(screen.getByText('reports.types.fiscalPurchasesBook')).toBeInTheDocument();
    expect(screen.getByText('reports.types.fiscalIgtfSummary')).toBeInTheDocument();
  });

  it('shows quincena presets after selecting a fiscal book', async () => {
    const user = userEvent.setup();
    wrap(<ReportGenerator category="fiscal" onGenerated={vi.fn()} />);
    await user.click(screen.getByText('reports.types.fiscalSalesBook'));
    expect(screen.getByText('reports.presets.firstQuincena')).toBeInTheDocument();
    expect(screen.getByText('reports.presets.secondQuincena')).toBeInTheDocument();
    expect(screen.getByText('reports.presets.currentMonth')).toBeInTheDocument();
    expect(screen.getByText('reports.presets.lastMonth')).toBeInTheDocument();
  });

  it('keeps the Fiscal (Venezuela) category tab', () => {
    wrap(
      <ReportsTemplatesPanel
        selectedReportId={null}
        onSelectReport={vi.fn()}
        onDeleteReport={vi.fn()}
      />,
    );
    expect(screen.getByText('reports.categories.fiscal')).toBeInTheDocument();
  });
});

describe('Fiscal book viewer', () => {
  it('renders sales book totals and the auxiliary disclaimer', () => {
    mockUseReport.mockReturnValue({
      data: baseReport({
        results: {
          rows: [
            {
              date: '2026-12-04',
              document_number: 'V-10',
              control_number: '—',
              customer_rif: 'J-1',
              customer_name: 'Cliente Uno',
              transaction_type: '01-Reg',
              total_bs: 116,
              total_usd: 2.9,
              exempt_bs: 0,
              taxable_base_bs: 100,
              iva_rate: 16,
              iva_bs: 16,
              iva_withheld_bs: 12,
              igtf_base_usd: 2.9,
              igtf_usd: 0.09,
              igtf_bs: 3.6,
            },
          ],
        },
      }),
      isLoading: false,
    } as unknown as ReturnType<typeof useReport>);

    wrap(<ReportViewer reportId="report-12345678" />);
    expect(screen.getAllByText('reports.fields.totalSales').length).toBeGreaterThan(0);
    expect(screen.getAllByText('reports.fields.ivaDebit').length).toBeGreaterThan(0);
    expect(screen.getByText('reports.fiscalDisclaimer')).toBeInTheDocument();
    expect(screen.getByText('V-10')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('shows ReportEmptyState when a fiscal book has no rows', () => {
    mockUseReport.mockReturnValue({
      data: baseReport({ type: 'fiscal_purchases_book', results: { rows: [] } }),
      isLoading: false,
    } as unknown as ReturnType<typeof useReport>);

    wrap(<ReportViewer reportId="report-12345678" />);
    expect(screen.getByTestId('report-empty-state')).toBeInTheDocument();
    expect(screen.getByText('reports.fiscalDisclaimer')).toBeInTheDocument();
  });

  it('renders IGTF totals for foreign-currency payments', () => {
    mockUseReport.mockReturnValue({
      data: baseReport({
        type: 'fiscal_igtf_summary',
        name: 'reports.types.fiscalIgtfSummary',
        results: {
          rows: [
            {
              date: '2026-12-10',
              document_number: 'V-1',
              payment_method_label: 'cash',
              currency: 'USD',
              foreign_currency: true,
              amount_usd: 50,
              amount_bs: 2000,
              igtf_base_usd: 50,
              igtf_base_bs: 2000,
              igtf_usd: 1.5,
              igtf_bs: 60,
            },
            {
              date: '2026-12-10',
              document_number: 'V-2',
              payment_method_label: 'pago_movil',
              currency: 'VES',
              foreign_currency: false,
              amount_usd: 50,
              amount_bs: 2000,
              igtf_base_usd: 0,
              igtf_base_bs: 0,
              igtf_usd: 0,
              igtf_bs: 0,
            },
          ],
        },
      }),
      isLoading: false,
    } as unknown as ReturnType<typeof useReport>);

    wrap(<ReportViewer reportId="report-12345678" />);
    expect(screen.getAllByText('reports.fields.igtfBaseUsd').length).toBeGreaterThan(0);
    expect(screen.getByText('reports.fields.vesPayments')).toBeInTheDocument();
    expect(screen.getAllByText(/\$\s*1[.,]50/).length).toBeGreaterThan(0);
  });
});

describe('Fiscal reports plan and role gates', () => {
  it('hides reports from Básico and employees', () => {
    const basico = filterVisibleGroups({
      effectiveRoleSlug: 'executive',
      systemRoleSlug: 'employee',
      userFeatures: ['sales', 'inventory'],
      shell: 'tenant',
      planName: 'basico',
    }).flatMap((group) => group.items.map((item) => item.path));
    const employee = filterVisibleGroups({
      effectiveRoleSlug: 'employee',
      systemRoleSlug: 'employee',
      userFeatures: ['basic_reports'],
      shell: 'tenant',
      planName: 'negocio',
    }).flatMap((group) => group.items.map((item) => item.path));
    expect(basico).not.toContain('/reports');
    expect(employee).not.toContain('/reports');
  });

  it('shows reports for Negocio managers', () => {
    const paths = filterVisibleGroups({
      effectiveRoleSlug: 'manager',
      systemRoleSlug: 'employee',
      userFeatures: ['basic_reports'],
      shell: 'tenant',
      planName: 'negocio',
    }).flatMap((group) => group.items.map((item) => item.path));
    expect(paths).toContain('/reports');
  });
});
