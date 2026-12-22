import { describe, expect, it } from 'vitest';
import {
  SOURCE_UI_CATALOG,
  adaptConfigToSource,
  defaultReportConfig,
  rangeForPreset,
} from '../dynamic-report-catalog';
import { formatMetricValue, formatMoney } from '../format-report-value';

describe('dynamic report catalog', () => {
  it('adapts groupBy and metrics when the source changes', () => {
    const config = defaultReportConfig('Ventas por categoría');
    const next = adaptConfigToSource(config, 'inventory');
    expect(next.source).toBe('inventory');
    expect(SOURCE_UI_CATALOG.inventory.groupBy).toContain(next.groupBy);
    expect(next.metrics.every((metric) => SOURCE_UI_CATALOG.inventory.metrics.includes(metric))).toBe(
      true,
    );
  });

  it('builds calendar month ranges', () => {
    const range = rangeForPreset('thisMonth');
    expect(range.from.endsWith('-01')).toBe(true);
    expect(range.to >= range.from).toBe(true);
  });
});

describe('report value formatting', () => {
  it('formats dual currency with tabular-friendly es-VE output', () => {
    expect(formatMoney({ usd: 49209.15, ves: 5533568.92 }, 'USD', 112.45)).toContain('$');
    expect(formatMoney({ usd: 49209.15, ves: 5533568.92 }, 'VES', 112.45)).toContain('Bs.');
  });

  it('formats margin as a percentage', () => {
    expect(formatMetricValue('margin', 27.2, 'USD', 112.45)).toContain('%');
  });
});
