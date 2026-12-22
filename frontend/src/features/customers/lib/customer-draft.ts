import type { Customer, UpdateCustomerRequest } from '../models/customer.model';

export interface CustomerDraft {
  idCardNumber: string;
  firstName: string;
  lastName: string;
  address: string;
  phoneNumber: string;
  email: string;
  available: boolean;
  isWithholdingAgent: boolean;
  withholdingPercentage: number;
  withholdingProof: string;
}

export function toCustomerDraft(customer: Customer): CustomerDraft {
  return {
    idCardNumber: customer.idCardNumber,
    firstName: customer.firstName,
    lastName: customer.lastName,
    address: customer.address ?? '',
    phoneNumber: customer.phoneNumber ?? '',
    email: customer.email ?? '',
    available: customer.available,
    isWithholdingAgent: customer.isWithholdingAgent,
    withholdingPercentage: customer.withholdingPercentage ?? 75,
    withholdingProof: customer.withholdingProof ?? '',
  };
}

export function toCustomerUpdate(draft: CustomerDraft): UpdateCustomerRequest {
  return {
    idCardNumber: draft.idCardNumber,
    firstName: draft.firstName,
    lastName: draft.lastName,
    address: draft.address || undefined,
    phoneNumber: draft.phoneNumber || undefined,
    email: draft.email || undefined,
    available: draft.available,
    isWithholdingAgent: draft.isWithholdingAgent,
    withholdingPercentage: draft.isWithholdingAgent ? draft.withholdingPercentage : undefined,
    withholdingProof: draft.withholdingProof || undefined,
  };
}
