import type {
  DiscountCodeDuration,
  DiscountCodeType,
} from '../models/admin-discount-code.model';

export interface DiscountCodeFormState {
  code: string;
  type: DiscountCodeType;
  value: string;
  monthly: boolean;
  annual: boolean;
  duration: DiscountCodeDuration;
  durationCycles: string;
  maxRedemptions: string;
  maxPerOrg: string;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
  note: string;
  planIds: string[];
}

export const EMPTY_DISCOUNT_CODE_FORM: DiscountCodeFormState = {
  code: '',
  type: 'PERCENTAGE',
  value: '50',
  monthly: true,
  annual: true,
  duration: 'ONCE',
  durationCycles: '3',
  maxRedemptions: '',
  maxPerOrg: '1',
  startsAt: '',
  expiresAt: '',
  isActive: true,
  note: '',
  planIds: [],
};
