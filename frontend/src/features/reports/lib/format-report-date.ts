const EM_DASH = '\u2014';

/** Formats report dates as `dd/MM/yyyy` without shifting calendar days across timezones. */
export function formatReportDate(value: unknown): string {
  if (value == null || value === '') return EM_DASH;
  const raw = String(value).trim();
  if (!raw) return EM_DASH;

  const isoDay = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoDay) {
    return `${isoDay[3]}/${isoDay[2]}/${isoDay[1]}`;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;

  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${parsed.getUTCFullYear()}`;
}

export function formatReportPeriod(dateFrom?: unknown, dateTo?: unknown): string | undefined {
  const from = dateFrom != null && dateFrom !== '' ? formatReportDate(dateFrom) : '';
  const to = dateTo != null && dateTo !== '' ? formatReportDate(dateTo) : '';
  const fromOk = Boolean(from) && from !== EM_DASH;
  const toOk = Boolean(to) && to !== EM_DASH;
  if (!fromOk && !toOk) return undefined;
  if (fromOk && toOk) return `${from} \u2013 ${to}`;
  return fromOk ? from : to;
}
