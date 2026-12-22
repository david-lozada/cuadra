export function formatBcvRate(rate: number): string {
  return `Bs. ${rate.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatBcvDelta(current: number, previous: number | null): string | null {
  if (previous == null || previous === 0) return null;
  const pct = ((current - previous) / previous) * 100;
  const rounded = Math.round(pct * 10) / 10;
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded.toLocaleString('es-VE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

export function previousBcvRate(
  days: Array<{ date: string; rateBcvUsd: number | null }>,
  latestDate: string,
): number | null {
  const latestDay = latestDate.slice(0, 10);
  const previous = days
    .filter((day) => day.rateBcvUsd != null && day.date.slice(0, 10) < latestDay)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  return previous?.rateBcvUsd ?? null;
}
