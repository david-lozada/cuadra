export type CasheaReceivableStatus = 'pending' | 'settled' | 'credit_note';
export type CasheaStatusFilter = CasheaReceivableStatus | 'all';

export interface CasheaReceivable {
  id: string;
  saleId: string;
  saleCode: string | null;
  cashRegisterSessionId: string | null;
  orderCode: string;
  financedAmount: number;
  currency: string;
  casheaLevel: number | null;
  downPaymentPercent: number | null;
  casheaLine: string;
  commissionPercent: number | null;
  expectedNet: number | null;
  status: CasheaReceivableStatus;
  settledAt: string | null;
  settledNetAmount: number | null;
  commissionAmount: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SettleCasheaReceivableRequest {
  settledNetAmount: number;
  commissionAmount?: number;
  notes?: string;
}
