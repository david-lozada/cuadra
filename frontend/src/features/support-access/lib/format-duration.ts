export function formatSupportDurationMinutes(
  minutes: number,
  tp: (key: string, params: Record<string, string>) => string,
  prefix: 'settings.support' | 'admin.support' = 'settings.support',
): string {
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    if (prefix === 'admin.support') {
      if (hours === 1) return tp('admin.support.duration1h', {});
      if (hours === 2) return tp('admin.support.duration2h', {});
      if (hours === 4) return tp('admin.support.duration4h', {});
      if (hours === 24) return tp('admin.support.duration24h', {});
    }
    return tp('settings.support.durationHours', { count: String(hours) });
  }
  return tp('settings.support.durationMinutes', { count: String(minutes) });
}
