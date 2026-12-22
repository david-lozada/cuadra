import type { Supplier, UpdateSupplierRequest } from '../models/supplier.model';

export interface SupplierDraft {
  companyName: string;
  businessName: string;
  fiscalAddress: string;
  taxId: string;
  taxWithholdingAgent: boolean;
  firstName: string;
  lastName: string;
  address: string;
  phoneNumber: string;
  email: string;
  available: boolean;
}

export function toSupplierDraft(supplier: Supplier): SupplierDraft {
  return {
    companyName: supplier.companyName,
    businessName: supplier.businessName ?? '',
    fiscalAddress: supplier.fiscalAddress ?? '',
    taxId: supplier.taxId ?? '',
    taxWithholdingAgent: supplier.taxWithholdingAgent,
    firstName: supplier.firstName ?? '',
    lastName: supplier.lastName ?? '',
    address: supplier.address ?? '',
    phoneNumber: supplier.phoneNumber ?? '',
    email: supplier.email ?? '',
    available: supplier.available,
  };
}

export function toSupplierUpdate(draft: SupplierDraft): UpdateSupplierRequest {
  return {
    companyName: draft.companyName,
    businessName: draft.businessName || undefined,
    fiscalAddress: draft.fiscalAddress || undefined,
    taxId: draft.taxId || undefined,
    taxWithholdingAgent: draft.taxWithholdingAgent,
    firstName: draft.firstName || undefined,
    lastName: draft.lastName || undefined,
    address: draft.address || undefined,
    phoneNumber: draft.phoneNumber || undefined,
    email: draft.email || undefined,
    available: draft.available,
  };
}
