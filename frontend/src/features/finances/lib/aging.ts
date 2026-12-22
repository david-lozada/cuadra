export type AgingBucket = 'overdue' | 'dueSoon' | 'current';
export type TableFilter = 'overdue' | 'dueSoon' | 'all';

export interface AgingRecord {
  id: string;
  amount: number;
  credit: number;
  balance: number;
  issueDate: string | null;
  dueDate: string | null;
  status: number;
}

export interface BucketSummary {
  count: number;
  partyCount: number;
  total: number;
  avgOverdueDays: number;
  nextDueDate: string | null;
}

export interface AgingSummary {
  overdue: BucketSummary;
  dueSoon: BucketSummary;
  current: BucketSummary;
  openTotal: number;
  openCount: number;
}

export interface OverdueSlice {
  key: 'd1to15' | 'd16to30' | 'd30plus';
  total: number;
  pct: number;
}

export interface CashflowMonth {
  key: string;
  collected: number;
  paid: number;
}

const OPEN_STATUS = 0;
const DAY_MS = 86_400_000;

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function parseDay(iso: string | null): Date | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return startOfDay(parsed);
}

export function isOpenBalance(record: AgingRecord): boolean {
  return record.status === OPEN_STATUS && record.balance > 0.01;
}

export function overdueDays(dueDate: string | null, today: Date): number {
  const due = parseDay(dueDate);
  if (!due) return 0;
  const diff = Math.round((startOfDay(today).getTime() - due.getTime()) / DAY_MS);
  return diff > 0 ? diff : 0;
}

export function daysUntilDue(dueDate: string | null, today: Date): number | null {
  const due = parseDay(dueDate);
  if (!due) return null;
  return Math.round((due.getTime() - startOfDay(today).getTime()) / DAY_MS);
}

export function classifyRecord(record: AgingRecord, today: Date): AgingBucket | 'paid' {
  if (!isOpenBalance(record)) return 'paid';
  const until = daysUntilDue(record.dueDate, today);
  if (until === null) return 'current';
  if (until < 0) return 'overdue';
  if (until <= 7) return 'dueSoon';
  return 'current';
}

function emptyBucket(): BucketSummary {
  return { count: 0, partyCount: 0, total: 0, avgOverdueDays: 0, nextDueDate: null };
}

export function summarizeAging<T extends AgingRecord>(
  records: T[],
  today: Date,
  partyId: (row: T) => string | null,
): AgingSummary {
  const overdue = emptyBucket();
  const dueSoon = emptyBucket();
  const current = emptyBucket();
  const overdueParties = new Set<string>();
  const dueSoonParties = new Set<string>();
  const currentParties = new Set<string>();
  let overdueDaysSum = 0;
  let nextDue: Date | null = null;
  let openTotal = 0;
  let openCount = 0;

  for (const record of records) {
    const bucket = classifyRecord(record, today);
    if (bucket === 'paid') continue;
    openTotal += record.balance;
    openCount += 1;
    const party = partyId(record) ?? record.id;

    if (bucket === 'overdue') {
      overdue.count += 1;
      overdue.total += record.balance;
      overdueParties.add(party);
      overdueDaysSum += overdueDays(record.dueDate, today);
    } else if (bucket === 'dueSoon') {
      dueSoon.count += 1;
      dueSoon.total += record.balance;
      dueSoonParties.add(party);
      const due = parseDay(record.dueDate);
      if (due && (!nextDue || due < nextDue)) nextDue = due;
    } else {
      current.count += 1;
      current.total += record.balance;
      currentParties.add(party);
    }
  }

  overdue.partyCount = overdueParties.size;
  dueSoon.partyCount = dueSoonParties.size;
  current.partyCount = currentParties.size;
  overdue.avgOverdueDays = overdue.count > 0 ? Math.round(overdueDaysSum / overdue.count) : 0;
  dueSoon.nextDueDate = nextDue ? nextDue.toISOString() : null;

  return { overdue, dueSoon, current, openTotal, openCount };
}

export function overdueBreakdown(records: AgingRecord[], today: Date): OverdueSlice[] {
  const slices = { d1to15: 0, d16to30: 0, d30plus: 0 };
  let total = 0;
  for (const record of records) {
    if (classifyRecord(record, today) !== 'overdue') continue;
    const days = overdueDays(record.dueDate, today);
    total += record.balance;
    if (days <= 15) slices.d1to15 += record.balance;
    else if (days <= 30) slices.d16to30 += record.balance;
    else slices.d30plus += record.balance;
  }
  const pct = (value: number) => (total > 0 ? Math.round((value / total) * 100) : 0);
  return [
    { key: 'd1to15', total: slices.d1to15, pct: pct(slices.d1to15) },
    { key: 'd16to30', total: slices.d16to30, pct: pct(slices.d16to30) },
    { key: 'd30plus', total: slices.d30plus, pct: pct(slices.d30plus) },
  ];
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function recordMonth(record: AgingRecord): string | null {
  const source = record.issueDate ?? record.dueDate;
  const day = parseDay(source);
  return day ? monthKey(day) : null;
}

export function monthlyCashflow(
  receivables: AgingRecord[],
  payables: AgingRecord[],
  today: Date,
  months = 6,
): CashflowMonth[] {
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    keys.push(monthKey(d));
  }
  const collected = new Map(keys.map((key) => [key, 0]));
  const paid = new Map(keys.map((key) => [key, 0]));

  for (const record of receivables) {
    const key = recordMonth(record);
    if (key && collected.has(key)) {
      collected.set(key, (collected.get(key) ?? 0) + record.credit);
    }
  }
  for (const record of payables) {
    const key = recordMonth(record);
    if (key && paid.has(key)) {
      paid.set(key, (paid.get(key) ?? 0) + record.credit);
    }
  }

  return keys.map((key) => ({
    key,
    collected: collected.get(key) ?? 0,
    paid: paid.get(key) ?? 0,
  }));
}

export function inIssueRange(record: AgingRecord, from: string, to: string): boolean {
  const source = record.issueDate ?? record.dueDate;
  if (!source) return true;
  const day = source.substring(0, 10);
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
}

export function matchesTableFilter(record: AgingRecord, filter: TableFilter, today: Date): boolean {
  const bucket = classifyRecord(record, today);
  if (filter === 'all') return bucket !== 'paid';
  return bucket === filter;
}

export function sortByUrgency<T extends AgingRecord>(records: T[], today: Date): T[] {
  return [...records].sort((a, b) => {
    const aDays = overdueDays(a.dueDate, today);
    const bDays = overdueDays(b.dueDate, today);
    if (aDays !== bDays) return bDays - aDays;
    const aDue = parseDay(a.dueDate)?.getTime() ?? Number.POSITIVE_INFINITY;
    const bDue = parseDay(b.dueDate)?.getTime() ?? Number.POSITIVE_INFINITY;
    return aDue - bDue;
  });
}

export function toUsd(amount: number, rate: number | null): number | null {
  if (!rate || rate <= 0) return null;
  return amount / rate;
}

export function monthLabel(key: string, locale: string): string {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(year, (month ?? 1) - 1, 1);
  return date.toLocaleDateString(locale, { month: 'short' }).replace('.', '');
}

export function formatShortDate(iso: string | null, locale: string): string {
  const day = parseDay(iso);
  if (!day) return '—';
  return day.toLocaleDateString(locale, { day: '2-digit', month: 'short' }).replace('.', '');
}
