export interface ReminderDetails {
  partyName: string;
  documentCode: string;
  balanceLabel: string;
  dueLabel: string;
  overdueDays: number;
}

export function digitsOnly(phone: string | null | undefined): string {
  return (phone ?? '').replace(/\D/g, '');
}

export function whatsappDigits(phone: string | null | undefined): string {
  const digits = digitsOnly(phone);
  if (!digits) return '';
  if (digits.startsWith('58')) return digits;
  if (digits.startsWith('0') && digits.length >= 10) return `58${digits.slice(1)}`;
  if (digits.length === 10) return `58${digits}`;
  return digits;
}

export function buildReminderMessage(
  details: ReminderDetails,
  template: (details: ReminderDetails) => string,
): string {
  return template(details);
}

export function whatsappUrl(phone: string | null | undefined, message: string): string {
  const digits = whatsappDigits(phone);
  const text = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}

export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'absolute';
  area.style.left = '-9999px';
  document.body.appendChild(area);
  area.select();
  document.execCommand('copy');
  document.body.removeChild(area);
}
