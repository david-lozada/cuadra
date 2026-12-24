export {
  digitsOnly,
  whatsappDigits,
  whatsappUrl,
  copyText,
} from '@/lib/whatsapp';

export interface ReminderDetails {
  partyName: string;
  documentCode: string;
  balanceLabel: string;
  dueLabel: string;
  overdueDays: number;
}

export function buildReminderMessage(
  details: ReminderDetails,
  template: (details: ReminderDetails) => string,
): string {
  return template(details);
}
