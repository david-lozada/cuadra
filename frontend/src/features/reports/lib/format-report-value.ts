import type { MoneyValue, ReportCurrency } from '../models/dynamic-report.model';
import { isMoneyMetric } from './dynamic-report-catalog';

export function isMoneyValue(value: unknown): value is MoneyValue {
  return !!value && typeof value === 'object' && 'usd' in value && 'ves' in value;
}

export function formatNumber(value: number, digits = 0): string {
  return value.toLocaleString('es-VE', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatMoney(
  value: MoneyValue | number,
  currency: ReportCurrency,
  bcvRate: number,
): string {
  const amount =
    typeof value === 'number'
      ? currency === 'USD'
        ? value
        : value * (bcvRate || 0)
      : currency === 'USD'
        ? value.usd
        : value.ves || value.usd * (bcvRate || 0);
  const prefix = currency === 'USD' ? '$' : 'Bs.';
  return `${prefix} ${formatNumber(amount, 2)}`;
}

export function counterpartMoney(
  value: MoneyValue | number,
  currency: ReportCurrency,
  bcvRate: number,
): string {
  return formatMoney(value, currency === 'USD' ? 'VES' : 'USD', bcvRate);
}

export function formatMetricValue(
  metric: string,
  value: number | MoneyValue | undefined,
  currency: ReportCurrency,
  bcvRate: number,
): string {
  if (value === undefined) return '—';
  if (metric === 'margin') {
    const n = typeof value === 'number' ? value : value.usd;
    return `${formatNumber(n, 1)}%`;
  }
  if (isMoneyMetric(metric) || isMoneyValue(value)) {
    return formatMoney(value, currency, bcvRate);
  }
  return formatNumber(typeof value === 'number' ? value : 0, 0);
}

export function numericMetric(value: number | MoneyValue | undefined): number {
  if (value === undefined) return 0;
  return typeof value === 'number' ? value : value.usd;
}
