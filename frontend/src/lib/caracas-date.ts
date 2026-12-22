const CARACAS_TZ = 'America/Caracas';
const CARACAS_YMD = new Intl.DateTimeFormat('en-CA', {
  timeZone: CARACAS_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Calendar YYYY-MM-DD in America/Caracas, without a UTC day shift. */
export function caracasYmd(date: Date = new Date()): string {
  return CARACAS_YMD.format(date);
}

export function caracasFirstOfMonth(date: Date = new Date()): string {
  return `${caracasYmd(date).slice(0, 7)}-01`;
}

export function caracasFirstOfYear(date: Date = new Date()): string {
  return `${caracasYmd(date).slice(0, 4)}-01-01`;
}

export function caracasLastMonthRange(date: Date = new Date()): { from: string; to: string } {
  const ymd = caracasYmd(date);
  const year = Number(ymd.slice(0, 4));
  const month = Number(ymd.slice(5, 7));
  const lastMonth = month === 1 ? 12 : month - 1;
  const lastYear = month === 1 ? year - 1 : year;
  const lastDay = new Date(Date.UTC(lastYear, lastMonth, 0)).getUTCDate();
  const mm = String(lastMonth).padStart(2, '0');
  return {
    from: `${lastYear}-${mm}-01`,
    to: `${lastYear}-${mm}-${String(lastDay).padStart(2, '0')}`,
  };
}
