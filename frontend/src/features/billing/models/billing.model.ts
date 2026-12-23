export interface Plan {
  id: string;
  name: string;
  label: string;
  amount: number;
  annualAmount?: number | null;
  currency: string;
  interval: string;
  features: string;
  maxUsers: number;
  maxCashRegisters?: number | null;
  isActive: boolean;
}

export interface CreateCheckoutSessionResponse {
  url: string;
  sessionId: string;
}
