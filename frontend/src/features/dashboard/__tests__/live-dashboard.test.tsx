import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { LiveDashboard } from '../components/live-dashboard';
import type { DashboardOverview } from '../models/dashboard-overview.model';
import type { SalesAnalytics } from '../models/dashboard-analytics.model';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string, p: Record<string, string>) => `${k}:${p.n ?? ''}`,
  }),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('../hooks/use-dashboard-overview', () => ({
  useDashboardOverview: vi.fn(),
}));

vi.mock('../hooks/use-dashboard-analytics', () => ({
  useDashboardSalesAnalytics: vi.fn(),
}));

import { useDashboardOverview } from '../hooks/use-dashboard-overview';
import { useDashboardSalesAnalytics } from '../hooks/use-dashboard-analytics';

const mockOverview = vi.mocked(useDashboardOverview);
const mockSalesAnalytics = vi.mocked(useDashboardSalesAnalytics);

const overview: DashboardOverview = {
  connection: { timezone: 'America/Caracas' },
  kpis: {
    todaySalesCount: 12,
    todayRevenue: 1540.5,
    avgTicket: 128.375,
    lowStockCount: 3,
    vsYesterday: { salesCount: 8.2, revenue: -4.5, avgTicket: 1.1 },
  },
  recentSales: [
    {
      id: 'sale-1',
      code: 'V-100',
      amount: 250,
      customerName: 'Ana Pérez',
      createdAt: new Date().toISOString(),
    },
  ],
  stockAlerts: [
    { id: 'p-low', name: 'Harina PAN', totalExistence: 2 },
    { id: 'p-out', name: 'Aceite 1L', totalExistence: 0 },
  ],
  arAp: {
    receivableTotal: 800,
    receivableOverdue: 120,
    payableTotal: 450,
    payableDue7d: 90,
  },
};

const salesAnalytics: SalesAnalytics = {
  recentSales: [],
  monthlySales: [
    { month: '2026-10', count: 4 },
    { month: '2026-11', count: 7 },
    { month: '2026-12', count: 9 },
  ],
  totalSales: 20,
  totalRevenue: 5000,
};

function mockLoaded(data: DashboardOverview = overview) {
  mockOverview.mockReturnValue({
    data,
    isLoading: false,
    streamStatus: 'live',
  } as ReturnType<typeof useDashboardOverview>);
  mockSalesAnalytics.mockReturnValue({
    data: salesAnalytics,
    isLoading: false,
  } as ReturnType<typeof useDashboardSalesAnalytics>);
}

describe('LiveDashboard bento layout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading skeletons while overview is loading', () => {
    mockOverview.mockReturnValue({
      data: undefined,
      isLoading: true,
      streamStatus: 'connecting',
    } as ReturnType<typeof useDashboardOverview>);
    mockSalesAnalytics.mockReturnValue({
      data: undefined,
      isLoading: true,
    } as ReturnType<typeof useDashboardSalesAnalytics>);

    const { container } = render(<LiveDashboard />);
    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
  });

  it('renders the four bento tiles with hero sales metrics', () => {
    mockLoaded();
    render(<LiveDashboard />);

    expect(screen.getByTestId('dashboard-bento')).toBeInTheDocument();
    expect(screen.getByTestId('tile-sales-hero')).toBeInTheDocument();
    expect(screen.getByTestId('tile-cashflow')).toBeInTheDocument();
    expect(screen.getByTestId('tile-sales-feed')).toBeInTheDocument();
    expect(screen.getByTestId('tile-stock-alerts')).toBeInTheDocument();

    const hero = screen.getByTestId('tile-sales-hero');
    expect(within(hero).getByText(/Bs\.\s*1[.\s]?540,50/)).toBeInTheDocument();
    expect(within(hero).getByText('12')).toBeInTheDocument();
    expect(within(hero).getAllByText('dashboard.kpi.vsYesterday').length).toBeGreaterThan(0);
  });

  it('embeds the monthly sales trend chart in the hero tile', () => {
    mockLoaded();
    render(<LiveDashboard />);

    const hero = screen.getByTestId('tile-sales-hero');
    expect(within(hero).getByTestId('sales-trend-chart')).toBeInTheDocument();
    expect(within(hero).getByText('9')).toBeInTheDocument();
  });

  it('does not render standalone avg ticket or low stock KPI cards', () => {
    mockLoaded();
    render(<LiveDashboard />);

    expect(screen.queryByText('dashboard.kpi.avgTicket')).not.toBeInTheDocument();
    expect(screen.queryByText('dashboard.kpi.lowStock')).not.toBeInTheDocument();
  });

  it('leads cashflow with overdue receivables and payables due in 7 days', () => {
    mockLoaded();
    render(<LiveDashboard />);

    const cashflow = screen.getByTestId('tile-cashflow');
    const overdue = within(cashflow).getByText('dashboard.arap.receivableOverdue');
    expect(overdue).toBeInTheDocument();
    expect(within(cashflow).getByText('dashboard.arap.payableDue7d')).toBeInTheDocument();
    expect(within(cashflow).getByText(/Bs\.\s*120,00/)).toHaveClass('text-destructive');
    expect(within(cashflow).getByText('dashboard.arap.receivable')).toBeInTheDocument();
    expect(within(cashflow).getByText('dashboard.arap.payable')).toBeInTheDocument();
  });

  it('omits the cashflow tile when arAp is absent', () => {
    mockLoaded({ ...overview, arAp: undefined });
    render(<LiveDashboard />);

    expect(screen.queryByTestId('tile-cashflow')).not.toBeInTheDocument();
    expect(screen.getByTestId('tile-sales-hero')).toBeInTheDocument();
    expect(screen.getByTestId('tile-stock-alerts')).toBeInTheDocument();
  });

  it('keeps Open POS in the live sales feed header when sales exist', () => {
    mockLoaded();
    render(<LiveDashboard />);

    const feed = screen.getByTestId('tile-sales-feed');
    const posLink = within(feed).getByRole('link', { name: 'dashboard.live.openPos' });
    expect(posLink).toHaveAttribute('href', '/pos');
    expect(within(feed).getByText('V-100')).toBeInTheDocument();
    expect(within(feed).getByText('Ana Pérez')).toBeInTheDocument();
    expect(within(feed).getByText(/Bs\.\s*250,00/)).toBeInTheDocument();
  });

  it('shows the low-stock count badge and prioritizes zero-stock items', () => {
    mockLoaded();
    render(<LiveDashboard />);

    const stock = screen.getByTestId('tile-stock-alerts');
    expect(within(stock).getByTestId('low-stock-badge')).toHaveTextContent('3');

    const items = within(stock).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Aceite 1L');
    expect(items[0]).toHaveTextContent('0');
    expect(within(items[0]).getByText('0')).toHaveClass('text-destructive');
    expect(items[1]).toHaveTextContent('Harina PAN');
  });

  it('hides the live indicator while the stream is healthy', () => {
    mockLoaded();
    render(<LiveDashboard />);

    expect(screen.queryByText('dashboard.live.connected')).not.toBeInTheDocument();
    expect(screen.queryByText('dashboard.live.idle')).not.toBeInTheDocument();
  });

  it('surfaces a subtle indicator when the stream is reconnecting', () => {
    mockLoaded();
    mockOverview.mockReturnValue({
      data: overview,
      isLoading: false,
      streamStatus: 'reconnecting',
    } as ReturnType<typeof useDashboardOverview>);

    render(<LiveDashboard />);
    expect(screen.getByText('dashboard.live.reconnecting')).toBeInTheDocument();
  });
});
