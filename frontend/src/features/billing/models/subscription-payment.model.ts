export interface SystemPagoMovilConfig {
  pagoMovil: {
    phoneNumber: string | null;
    bankId: string | null;
    idNumber: string | null;
  };
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  label: string;
  amount: number;
  annualAmount?: number | null;
}

export interface SubscriptionPayment {
  id: string;
  organizationId: string;
  planId: string;
  method: 'pago_movil' | 'cash_usd' | 'courtesy';
  amountUsd: number;
  originalAmountUsd?: number | null;
  discountAmountUsd?: number | null;
  discountCodeSnapshot?: string | null;
  billingInterval?: 'monthly' | 'annual' | string;
  status: 'pending' | 'approved' | 'rejected';
  bankId?: string | null;
  phoneNumber?: string | null;
  reference?: string | null;
  proofImage?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  notes?: string | null;
  createdAt: string;
  plan: SubscriptionPlan;
  organization?: {
    id: string;
    name: string;
    slug: string;
    fiscalName?: string | null;
    taxId?: string | null;
    fiscalAddress?: string | null;
    billingEmail?: string | null;
  };
  reviewer?: { id: string; firstName: string; lastName: string } | null;
  invoice?: {
    id: string;
    invoiceNumber: string;
    status: string;
    documentType: string;
    issuedAt: string;
  } | null;
}

export interface FiscalProfile {
  id: string;
  name: string;
  fiscalName: string | null;
  taxId: string | null;
  fiscalAddress: string | null;
  billingEmail: string | null;
}

export interface UpdateFiscalProfileRequest {
  fiscalName?: string | null;
  taxId?: string | null;
  fiscalAddress?: string | null;
  billingEmail?: string | null;
}

export interface CreateSubscriptionPaymentRequest {
  planId: string;
  method: 'pago_movil' | 'cash_usd' | 'courtesy';
  billingInterval?: 'monthly' | 'annual';
  bankId?: string;
  phoneNumber?: string;
  reference?: string;
  proofImage?: string;
  discountCode?: string;
}

export interface DiscountQuote {
  code: string;
  type: 'PERCENTAGE' | 'FIXED_USD';
  value: number;
  originalAmountCents: number;
  discountAmountCents: number;
  finalAmountCents: number;
  isCourtesy: boolean;
}

export interface ValidateDiscountRequest {
  code: string;
  planId: string;
  billingInterval?: 'monthly' | 'annual';
}

export interface ReviewSubscriptionPaymentRequest {
  status: 'approved' | 'rejected';
  notes?: string;
}

export interface AdminSubscriptionPaymentFilters {
  status?: 'pending' | 'approved' | 'rejected';
  planId?: string;
  planSlug?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  limit?: number;
}
