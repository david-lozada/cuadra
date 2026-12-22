import { describe, expect, it } from 'vitest';
import {
  classifyRecord,
  monthlyCashflow,
  overdueBreakdown,
  overdueDays,
  summarizeAging,
  type AgingRecord,
} from '../lib/aging';

const today = new Date(2026, 11, 22);

function rec(partial: Partial<AgingRecord> & Pick<AgingRecord, 'id'>): AgingRecord {
  return {
    amount: 100,
    credit: 0,
    balance: 100,
    issueDate: '2026-12-01T00:00:00.000Z',
    dueDate: '2026-12-30T00:00:00.000Z',
    status: 0,
    ...partial,
  };
}

describe('aging helpers', () => {
  it('classifies overdue, due soon, and current open balances', () => {
    expect(classifyRecord(rec({ id: '1', dueDate: '2026-12-10T00:00:00.000Z' }), today)).toBe('overdue');
    expect(classifyRecord(rec({ id: '2', dueDate: '2026-12-24T00:00:00.000Z' }), today)).toBe('dueSoon');
    expect(classifyRecord(rec({ id: '3', dueDate: '2026-12-22T00:00:00.000Z' }), today)).toBe('dueSoon');
    expect(classifyRecord(rec({ id: '4', dueDate: '2027-01-15T00:00:00.000Z' }), today)).toBe('current');
    expect(classifyRecord(rec({ id: '5', status: 1, balance: 0 }), today)).toBe('paid');
  });

  it('summarizes buckets from real balances and unique parties', () => {
    const summary = summarizeAging(
      [
        rec({ id: 'a', balance: 50, dueDate: '2026-12-01T00:00:00.000Z' }),
        rec({ id: 'b', balance: 70, dueDate: '2026-12-05T00:00:00.000Z' }),
        rec({ id: 'c', balance: 20, dueDate: '2026-12-26T00:00:00.000Z' }),
        rec({ id: 'd', balance: 30, dueDate: '2027-01-20T00:00:00.000Z' }),
      ],
      today,
      (row) => row.id,
    );
    expect(summary.overdue.total).toBe(120);
    expect(summary.overdue.count).toBe(2);
    expect(summary.dueSoon.total).toBe(20);
    expect(summary.current.total).toBe(30);
    expect(summary.openTotal).toBe(170);
    expect(summary.overdue.avgOverdueDays).toBeGreaterThan(0);
  });

  it('breaks overdue balances into 1-15, 16-30 and 30+ day slices', () => {
    const slices = overdueBreakdown(
      [
        rec({ id: '1', balance: 10, dueDate: '2026-12-12T00:00:00.000Z' }),
        rec({ id: '2', balance: 30, dueDate: '2026-11-30T00:00:00.000Z' }),
        rec({ id: '3', balance: 60, dueDate: '2026-10-01T00:00:00.000Z' }),
      ],
      today,
    );
    expect(overdueDays('2026-12-12T00:00:00.000Z', today)).toBe(10);
    expect(slices[0]).toMatchObject({ key: 'd1to15', total: 10, pct: 10 });
    expect(slices[1]).toMatchObject({ key: 'd16to30', total: 30, pct: 30 });
    expect(slices[2]).toMatchObject({ key: 'd30plus', total: 60, pct: 60 });
  });

  it('builds a six-month cashflow and keeps empty months at zero', () => {
    const months = monthlyCashflow(
      [rec({ id: 'ar', credit: 40, issueDate: '2026-12-02T00:00:00.000Z' })],
      [rec({ id: 'ap', credit: 15, issueDate: '2026-11-08T00:00:00.000Z' })],
      today,
    );
    expect(months).toHaveLength(6);
    expect(months[5]).toMatchObject({ key: '2026-12', collected: 40, paid: 0 });
    expect(months[4]).toMatchObject({ key: '2026-11', collected: 0, paid: 15 });
    expect(months[0].collected).toBe(0);
    expect(months[0].paid).toBe(0);
  });
});
