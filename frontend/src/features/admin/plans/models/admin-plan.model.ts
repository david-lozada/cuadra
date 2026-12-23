export interface AdminPlan {
  id: string;
  name: string;
  label: string;
  amount: number;
  annualAmount?: number | null;
  currency: string;
  interval: string;
  features: string;
  maxUsers: number;
  maxCashRegisters: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAdminPlanRequest {
  name: string;
  label: string;
  amount: number;
  annualAmount?: number;
  currency?: string;
  interval: string;
  features?: string;
  maxUsers?: number;
  maxCashRegisters?: number | null;
  isActive?: boolean;
}

export interface UpdateAdminPlanRequest {
  name?: string;
  label?: string;
  amount?: number;
  annualAmount?: number;
  currency?: string;
  interval?: string;
  features?: string;
  maxUsers?: number;
  maxCashRegisters?: number | null;
  isActive?: boolean;
}
