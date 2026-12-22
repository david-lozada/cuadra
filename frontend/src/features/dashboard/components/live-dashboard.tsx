'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Minus,
  ShoppingCart,
  Wallet,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useDashboardOverview, type StreamStatus } from '../hooks/use-dashboard-overview';
import { useDashboardSalesAnalytics } from '../hooks/use-dashboard-analytics';
import { formatMoney } from '../lib/format-money';
import type {
  DashboardArAp,
  DashboardKpis,
  DashboardSaleFeedItem,
  DashboardStockAlert,
} from '../models/dashboard-overview.model';
import { SalesTrendsPanel } from './sales-trends-panel';

function formatPct(pct: number | null): { text: string; tone: 'up' | 'down' | 'flat' } {
  if (pct === null || Number.isNaN(pct)) return { text: '—', tone: 'flat' };
  const rounded = Math.round(pct * 10) / 10;
  if (rounded > 0) return { text: `${rounded}%`, tone: 'up' };
  if (rounded < 0) return { text: `${Math.abs(rounded)}%`, tone: 'down' };
  return { text: '0%', tone: 'flat' };
}

function relativeTime(
  iso: string,
  tp: (k: string, p: Record<string, string>) => string,
  t: (k: string) => string,
): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return t('dashboard.live.justNow');
  if (mins < 60) return tp('dashboard.live.minutesAgo', { n: String(mins) });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return tp('dashboard.live.hoursAgo', { n: String(hours) });
  return tp('dashboard.live.daysAgo', { n: String(Math.floor(hours / 24)) });
}

function StreamHint({ status }: { status: StreamStatus }) {
  const { t } = useI18n();
  if (status !== 'reconnecting') return null;

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span className="h-2 w-2 rounded-full bg-warning animate-pulse" />
      {t('dashboard.live.reconnecting')}
    </span>
  );
}

function Delta({ pct }: { pct: number | null }) {
  const { t } = useI18n();
  const { text, tone } = formatPct(pct);
  const cls =
    tone === 'up'
      ? 'text-success'
      : tone === 'down'
        ? 'text-destructive'
        : 'text-muted-foreground';
  const Icon = tone === 'up' ? ArrowUpRight : tone === 'down' ? ArrowDownRight : Minus;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs ${cls}`}>
      <Icon className="h-3 w-3" />
      {text}
      <span className="text-muted-foreground ml-1">{t('dashboard.kpi.vsYesterday')}</span>
    </span>
  );
}

function TileShell({
  testId,
  className,
  children,
}: {
  testId: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card
      data-testid={testId}
      className={`neo-raised min-h-0 min-w-0 border-0 shadow-none ${className ?? ''}`}
    >
      <CardContent className="flex h-full flex-col p-4">{children}</CardContent>
    </Card>
  );
}

function SalesHeroTile({
  kpis,
  monthlySales,
  chartLoading,
}: {
  kpis: DashboardKpis;
  monthlySales: { month: string; count: number }[];
  chartLoading: boolean;
}) {
  const { t } = useI18n();

  return (
    <TileShell testId="tile-sales-hero" className="lg:col-span-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">{t('dashboard.kpi.revenueToday')}</p>
          <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums text-foreground">
            {formatMoney(kpis.todayRevenue)}
          </p>
        </div>
        <Delta pct={kpis.vsYesterday.revenue} />
      </div>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-sm text-muted-foreground">
          {t('dashboard.kpi.salesToday')}
          <span className="ml-2 text-lg font-semibold tabular-nums text-foreground">
            {kpis.todaySalesCount.toLocaleString('es-VE')}
          </span>
        </p>
        <Delta pct={kpis.vsYesterday.salesCount} />
      </div>
      <div className="mt-4 min-h-0 flex-1">
        <p className="mb-2 text-xs font-medium text-muted-foreground">
          {t('dashboard.analytics.salesTrends')}
        </p>
        {chartLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <SalesTrendsPanel data={monthlySales} compact />
        )}
      </div>
    </TileShell>
  );
}

function CashflowTile({ arAp }: { arAp: DashboardArAp }) {
  const { t } = useI18n();
  const overdue = arAp.receivableOverdue > 0;

  return (
    <TileShell testId="tile-cashflow">
      <div className="mb-3 flex items-center gap-2">
        <Wallet className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">{t('dashboard.arap.title')}</h3>
      </div>
      <div className="space-y-4">
        <div>
          <p className={`text-xs ${overdue ? 'text-destructive' : 'text-muted-foreground'}`}>
            {t('dashboard.arap.receivableOverdue')}
          </p>
          <p
            className={`mt-1 text-2xl font-bold tracking-tight tabular-nums ${
              overdue ? 'text-destructive' : 'text-foreground'
            }`}
          >
            {formatMoney(arAp.receivableOverdue)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t('dashboard.arap.receivable')}
            <span className="ml-1.5 tabular-nums">{formatMoney(arAp.receivableTotal)}</span>
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{t('dashboard.arap.payableDue7d')}</p>
          <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-foreground">
            {formatMoney(arAp.payableDue7d)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t('dashboard.arap.payable')}
            <span className="ml-1.5 tabular-nums">{formatMoney(arAp.payableTotal)}</span>
          </p>
        </div>
      </div>
    </TileShell>
  );
}

function SalesFeed({ sales }: { sales: DashboardSaleFeedItem[] }) {
  const { t, tp } = useI18n();
  if (sales.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
        <ShoppingCart className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm font-medium">{t('dashboard.live.emptySales')}</p>
      </div>
    );
  }
  return (
    <ul className="max-h-[320px] divide-y divide-border overflow-y-auto">
      {sales.map((s, i) => (
        <li key={s.id} className="flex items-center gap-3 py-2.5 text-sm">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${i === 0 ? 'bg-success' : 'bg-muted-foreground/30'}`}
          />
          <span className="w-20 truncate font-medium">{s.code ?? '—'}</span>
          <span className="flex-1 truncate text-muted-foreground">{s.customerName}</span>
          <span className="font-semibold tabular-nums">{formatMoney(s.amount)}</span>
          <span className="w-16 shrink-0 whitespace-nowrap text-right text-xs text-muted-foreground">
            {relativeTime(s.createdAt, tp, t)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function SalesFeedTile({
  sales,
  wide,
}: {
  sales: DashboardSaleFeedItem[];
  wide?: boolean;
}) {
  const { t } = useI18n();

  return (
    <TileShell testId="tile-sales-feed" className={wide ? 'lg:col-span-3' : 'lg:col-span-2'}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShoppingCart className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">{t('dashboard.live.salesFeed')}</h3>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/pos">{t('dashboard.live.openPos')}</Link>
        </Button>
      </div>
      <SalesFeed sales={sales} />
    </TileShell>
  );
}

function StockAlertsTile({
  alerts,
  lowStockCount,
}: {
  alerts: DashboardStockAlert[];
  lowStockCount: number;
}) {
  const { t } = useI18n();
  const sorted = [...alerts].sort((a, b) => a.totalExistence - b.totalExistence);

  return (
    <TileShell testId="tile-stock-alerts">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">
            {t('dashboard.analytics.stockAlerts')}
          </h3>
        </div>
        <Badge
          data-testid="low-stock-badge"
          variant={lowStockCount > 0 ? 'warning' : 'secondary'}
        >
          {lowStockCount}
        </Badge>
      </div>
      {sorted.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">{t('dashboard.analytics.stockAlertNone')}</p>
      ) : (
        <ul className="max-h-[280px] space-y-2 overflow-y-auto">
          {sorted.map((a) => (
            <li key={a.id} className="flex items-center gap-2 text-sm">
              <AlertTriangle
                className={`h-4 w-4 shrink-0 ${a.totalExistence <= 0 ? 'text-destructive' : 'text-warning'}`}
              />
              <span className="flex-1 truncate">{a.name}</span>
              <span
                className={`font-medium tabular-nums ${a.totalExistence <= 0 ? 'text-destructive' : ''}`}
              >
                {a.totalExistence}
              </span>
            </li>
          ))}
        </ul>
      )}
    </TileShell>
  );
}

function BentoSkeleton({ withCashflow }: { withCashflow: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Skeleton className="h-64 lg:col-span-2" />
      {withCashflow ? <Skeleton className="h-64" /> : <Skeleton className="hidden h-64 lg:block" />}
      <Skeleton className="h-64 lg:col-span-2" />
      <Skeleton className="h-64" />
    </div>
  );
}

export function LiveDashboard() {
  const { data, isLoading, streamStatus } = useDashboardOverview();
  const salesAnalytics = useDashboardSalesAnalytics();

  if (isLoading || !data) {
    return <BentoSkeleton withCashflow />;
  }

  const monthlySales = salesAnalytics.data?.monthlySales ?? [];

  return (
    <div className="flex flex-col gap-3 pb-2">
      {streamStatus === 'reconnecting' ? (
        <div className="flex justify-end">
          <StreamHint status={streamStatus} />
        </div>
      ) : null}
      <div
        data-testid="dashboard-bento"
        className="grid grid-cols-1 gap-4 lg:grid-cols-3"
      >
        <SalesHeroTile
          kpis={data.kpis}
          monthlySales={monthlySales}
          chartLoading={salesAnalytics.isLoading}
        />
        {data.arAp ? (
          <CashflowTile arAp={data.arAp} />
        ) : (
          <StockAlertsTile alerts={data.stockAlerts} lowStockCount={data.kpis.lowStockCount} />
        )}
        <SalesFeedTile sales={data.recentSales} wide={!data.arAp} />
        {data.arAp ? (
          <StockAlertsTile alerts={data.stockAlerts} lowStockCount={data.kpis.lowStockCount} />
        ) : null}
      </div>
    </div>
  );
}
