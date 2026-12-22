export function formatVes(amount: number, locale: string): string {
  const tag = locale === 'en' ? 'en-US' : 'es-VE';
  return `Bs. ${amount.toLocaleString(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatUsd(amount: number, locale: string): string {
  const tag = locale === 'en' ? 'en-US' : 'es-VE';
  return `$ ${amount.toLocaleString(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function dash(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : '—';
}

export function formatDate(value: string | null | undefined, locale: string): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(locale === 'en' ? 'en-US' : 'es-VE');
}
