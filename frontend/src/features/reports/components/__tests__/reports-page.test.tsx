import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ReportsPage } from '../reports-page';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
    locale: 'es',
  }),
}));

vi.mock('@/hooks/use-plan-level', () => ({
  usePlanLevel: vi.fn(),
}));

vi.mock('../reports-fixed-page', () => ({
  ReportsFixedPage: () => <div>fixed-templates</div>,
}));

vi.mock('@/features/exchange-rates/services/exchange-rate.service', () => ({
  exchangeRateService: { getLatest: vi.fn().mockResolvedValue({ rateBcvUsd: 1 }) },
}));

vi.mock('../../hooks/use-reports', () => ({
  useDynamicReport: () => ({ data: undefined, isLoading: false, isError: false }),
  useSavedReports: () => ({ data: { data: [] } }),
  useSaveReport: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReports: () => ({ data: { data: [] }, refetch: vi.fn() }),
  useDeleteReport: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import { usePlanLevel } from '@/hooks/use-plan-level';

const mockUsePlanLevel = vi.mocked(usePlanLevel);

function renderReports() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <ReportsPage />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('ReportsPage plan gating', () => {
  it('shows fixed templates and hides the dynamic builder on Negocio', () => {
    mockUsePlanLevel.mockReturnValue(false);
    renderReports();
    expect(screen.getByText('fixed-templates')).toBeInTheDocument();
    expect(screen.queryByText('reports.builder.newReport')).not.toBeInTheDocument();
  });

  it('shows the dynamic builder on Profesional', () => {
    mockUsePlanLevel.mockReturnValue(true);
    renderReports();
    expect(screen.getByText('reports.builder.newReport')).toBeInTheDocument();
    expect(screen.queryByText('fixed-templates')).not.toBeInTheDocument();
  });
});
