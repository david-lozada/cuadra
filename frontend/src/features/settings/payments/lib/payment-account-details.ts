import type { PaymentAccountType } from '../models/payment-account.model';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VE_PHONE_RE = /^(?:\+58|0)?4\d{9}$/;
const ID_NUMBER_RE = /^[VEJGPCvejgpc]-?\d{5,12}$|^\d{5,12}$/;

export function validatePaymentAccountDetails(
  type: PaymentAccountType,
  details: Record<string, string>,
): string | null {
  const trim = (key: string) => (details[key] ?? '').trim();

  if (type === 'pago_movil') {
    if (!trim('bankId')) return 'collectionMethods.error.bank';
    if (!VE_PHONE_RE.test(trim('phoneNumber').replace(/[\s-]/g, ''))) {
      return 'collectionMethods.error.phone';
    }
    if (!ID_NUMBER_RE.test(trim('idNumber'))) return 'collectionMethods.error.idNumber';
    return null;
  }

  if (type === 'zelle') {
    const email = trim('email');
    const phone = trim('phone');
    if (!email && !phone) return 'collectionMethods.error.zelleContact';
    if (email && !EMAIL_RE.test(email)) return 'collectionMethods.error.email';
    if (!trim('holderName')) return 'collectionMethods.error.holderName';
    return null;
  }

  if (type === 'transferencia_usd') {
    if (!trim('bankName') || !trim('accountNumber') || !trim('holderName')) {
      return 'collectionMethods.error.required';
    }
    return null;
  }

  if (type === 'transferencia_ves') {
    if (!trim('bankId')) return 'collectionMethods.error.bank';
    if (!/^\d{20}$/.test(trim('accountNumber').replace(/\s/g, ''))) {
      return 'collectionMethods.error.accountNumber';
    }
    if (!ID_NUMBER_RE.test(trim('idNumber'))) return 'collectionMethods.error.idNumber';
    if (!trim('holderName')) return 'collectionMethods.error.holderName';
    return null;
  }

  if (type === 'binance_pay') {
    const payId = trim('payId');
    const email = trim('email');
    if (!payId && !email) return 'collectionMethods.error.binanceId';
    if (email && !EMAIL_RE.test(email)) return 'collectionMethods.error.email';
    if (!trim('holderName')) return 'collectionMethods.error.holderName';
    return null;
  }

  if (!trim('label') || !trim('instructions')) {
    return 'collectionMethods.error.required';
  }
  return null;
}

export function formatAccountSummary(
  type: PaymentAccountType,
  details: Record<string, string>,
): string {
  if (type === 'pago_movil') {
    return [details.bankId, details.phoneNumber, details.idNumber]
      .filter(Boolean)
      .join(' · ');
  }
  if (type === 'zelle') {
    return [details.email, details.phone, details.holderName]
      .filter(Boolean)
      .join(' · ');
  }
  if (type === 'transferencia_usd') {
    return [details.bankName, details.accountNumber, details.holderName]
      .filter(Boolean)
      .join(' · ');
  }
  if (type === 'transferencia_ves') {
    return [details.bankId, details.accountNumber, details.holderName]
      .filter(Boolean)
      .join(' · ');
  }
  if (type === 'binance_pay') {
    return [details.payId, details.email, details.holderName]
      .filter(Boolean)
      .join(' · ');
  }
  return [details.label, details.instructions].filter(Boolean).join(' · ');
}
