export type DiscountCodeType = 'PERCENTAGE' | 'FIXED_USD';
export type DiscountCodeDuration = 'ONCE' | 'REPEATING' | 'FOREVER';

export interface AdminDiscountCodePlan {
  id: string;
  name: string;
  label: string;
}

export interface AdminDiscountCode {
  id: string;
  code: string;
  type: DiscountCodeType;
  value: number;
  applicableIntervals: string[];
  duration: DiscountCodeDuration;
  durationCycles: number | null;
  maxRedemptions: number | null;
  maxPerOrg: number;
  reservedCount: number;
  redeemedCount: number;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  planIds: string[];
  plans: AdminDiscountCodePlan[];
  createdBy: { id: string; firstName: string; lastName: string };
  redemptionCount: number;
}

export interface CreateAdminDiscountCodeRequest {
  code: string;
  type: DiscountCodeType;
  value: number;
  applicableIntervals?: Array<'monthly' | 'annual'>;
  duration?: DiscountCodeDuration;
  durationCycles?: number;
  maxRedemptions?: number | null;
  maxPerOrg?: number;
  startsAt?: string | null;
  expiresAt?: string | null;
  isActive?: boolean;
  note?: string | null;
  planIds?: string[];
}

export type UpdateAdminDiscountCodeRequest = Partial<
  Omit<CreateAdminDiscountCodeRequest, 'code'>
>;

export interface AdminDiscountRedemption {
  id: string;
  status: 'RESERVED' | 'APPLIED' | 'RELEASED';
  cycleNumber: number;
  originalAmountCents: number;
  discountAmountCents: number;
  finalAmountCents: number;
  createdAt: string;
  organization: { id: string; name: string; slug: string };
  payment: {
    id: string;
    status: string;
    method: string;
    amountUsd: number;
    billingInterval: string;
    createdAt: string;
  };
}
