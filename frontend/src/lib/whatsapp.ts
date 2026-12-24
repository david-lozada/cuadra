export interface ReceiptWhatsAppDetails {
  storeName: string;
  saleCode: string;
  totalUsd: string;
  totalBs: string;
  receiptUrl: string;
  locale?: 'es' | 'en';
}

export interface PagoMovilReminderDetails {
  bank: string;
  phone: string;
  idNumber: string;
}

export interface CxCReminderDetails {
  customerName: string;
  storeName: string;
  documentCode: string;
  balanceUsd: string;
  balanceBs: string;
  dueDate?: string;
  pagoMovil?: PagoMovilReminderDetails | null;
  locale?: 'es' | 'en';
}

export function digitsOnly(phone: string | null | undefined): string {
  return (phone ?? '').replace(/\D/g, '');
}

export function whatsappDigits(phone: string | null | undefined): string {
  let digits = digitsOnly(phone);
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('58')) return digits;
  if (digits.startsWith('0') && digits.length >= 10) return `58${digits.slice(1)}`;
  if (digits.length === 10) return `58${digits}`;
  return digits;
}

export function whatsappUrl(phone: string | null | undefined, message: string): string {
  const digits = whatsappDigits(phone);
  const text = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function publicReceiptUrl(token: string, origin: string): string {
  return `${origin.replace(/\/$/, '')}/r/?token=${encodeURIComponent(token)}`;
}

export function buildReceiptWhatsAppMessage(details: ReceiptWhatsAppDetails): string {
  if (details.locale === 'en') {
    return [
      `Hello, here is your receipt from ${details.storeName}.`,
      `Sale ${details.saleCode}`,
      `Total: ${details.totalUsd} / ${details.totalBs}`,
      `View receipt: ${details.receiptUrl}`,
    ].join('\n');
  }
  return [
    `Hola, aquí está tu comprobante de ${details.storeName}.`,
    `Venta ${details.saleCode}`,
    `Total: ${details.totalUsd} / ${details.totalBs}`,
    `Ver comprobante: ${details.receiptUrl}`,
  ].join('\n');
}

export function buildCxCReminderMessage(details: CxCReminderDetails): string {
  const due = details.dueDate?.trim();
  const pago = details.pagoMovil;
  if (details.locale === 'en') {
    const lines = [
      `Hello ${details.customerName}, this is ${details.storeName}`,
      `This is a friendly reminder of the pending balance of ${details.balanceUsd} / ${details.balanceBs} for ${details.documentCode}.`,
    ];
    if (due) lines.push(`Due date: ${due}.`);
    if (pago) {
      lines.push(
        'You can pay with Pago Móvil:',
        `Bank: ${pago.bank}`,
        `Phone: ${pago.phone}`,
        `RIF/CI: ${pago.idNumber}`,
      );
    }
    lines.push('Thank you.');
    return lines.join('\n');
  }

  const lines = [
    `Hola ${details.customerName}, te escribimos de ${details.storeName}`,
    `Te recordamos el saldo pendiente de ${details.balanceUsd} / ${details.balanceBs} correspondiente a ${details.documentCode}.`,
  ];
  if (due) lines.push(`Fecha de vencimiento: ${due}.`);
  if (pago) {
    lines.push(
      'Puedes pagar por Pago Móvil:',
      `Banco: ${pago.bank}`,
      `Teléfono: ${pago.phone}`,
      `RIF/CI: ${pago.idNumber}`,
    );
  }
  lines.push('Quedamos atentos. ¡Gracias!');
  return lines.join('\n');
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
