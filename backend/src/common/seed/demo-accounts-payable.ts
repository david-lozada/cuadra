import { resolveArApStatus } from '../types/payment-method';

const AMOUNT = 75000;
const CREDIT = 0;
const EXCHANGE_RATE = 72;

export function demoAccountsPayableData(
  purchaseOrderId: string,
  organizationId: string,
) {
  return {
    idPurchaseOrder: purchaseOrderId,
    dueDate: new Date('2025-02-15'),
    issueDate: new Date('2025-01-15'),
    amount: AMOUNT,
    credit: CREDIT,
    amountUsd: AMOUNT / EXCHANGE_RATE,
    exchangeRate: EXCHANGE_RATE,
    status: resolveArApStatus(AMOUNT, CREDIT),
    organizationId,
  };
}
