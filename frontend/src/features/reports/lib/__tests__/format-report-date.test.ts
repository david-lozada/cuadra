import { describe, expect, it } from 'vitest';
import { formatReportDate, formatReportPeriod } from '../format-report-date';

describe('formatReportDate', () => {
  it('formats ISO timestamps as dd/MM/yyyy without timezone shift', () => {
    expect(formatReportDate('2026-12-22T00:00:00.000Z')).toBe('22/12/2026');
  });

  it('formats calendar dates as dd/MM/yyyy', () => {
    expect(formatReportDate('2026-01-05')).toBe('05/01/2026');
  });

  it('returns an em dash for empty values', () => {
    expect(formatReportDate(null)).toBe('\u2014');
    expect(formatReportDate('')).toBe('\u2014');
  });
});

describe('formatReportPeriod', () => {
  it('joins formatted from/to dates', () => {
    expect(formatReportPeriod('2026-12-01', '2026-12-22T00:00:00.000Z')).toBe('01/12/2026 \u2013 22/12/2026');
  });

  it('returns undefined when both ends are missing', () => {
    expect(formatReportPeriod(undefined, undefined)).toBeUndefined();
  });
});
