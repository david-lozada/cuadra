export type FinanceKind = 'receivable' | 'payable';

export interface FinanceRow {
  id: string;
  amount: number;
  credit: number;
  balance: number;
  issueDate: string | null;
  dueDate: string | null;
  status: number;
  partyId: string | null;
  partyName: string;
  partyTaxId: string | null;
  partyPhone: string | null;
  documentCode: string | null;
}
