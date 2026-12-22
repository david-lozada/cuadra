export function isPagoMovilFormComplete(input: {
  bankId: string;
  phoneNumber: string;
  reference: string;
}): boolean {
  return Boolean(
    input.bankId.trim() && input.phoneNumber.trim() && input.reference.trim(),
  );
}

export function vesEquivalent(amountUsd: number, rate: number | null | undefined): number | null {
  if (rate == null || !(rate > 0) || !(amountUsd >= 0)) return null;
  return Math.round(amountUsd * rate * 100) / 100;
}
