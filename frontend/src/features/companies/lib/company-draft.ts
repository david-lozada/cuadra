import type { Company, UpdateCompanyRequest } from '../models/company.model';

export interface CompanyDraft {
  taxId: string;
  name: string;
  address: string;
  phoneNumber: string;
  email: string;
  website: string;
  isWithholdingAgent: boolean;
  withholdingPercentage: number;
}

export function toCompanyDraft(company: Company): CompanyDraft {
  return {
    taxId: company.taxId,
    name: company.name,
    address: company.address,
    phoneNumber: company.phoneNumber,
    email: company.email,
    website: company.website ?? '',
    isWithholdingAgent: company.isWithholdingAgent ?? false,
    withholdingPercentage: company.withholdingPercentage ?? 75,
  };
}

export function toCompanyUpdate(draft: CompanyDraft): UpdateCompanyRequest {
  return {
    taxId: draft.taxId,
    name: draft.name,
    address: draft.address,
    phoneNumber: draft.phoneNumber,
    email: draft.email,
    website: draft.website || null,
    isWithholdingAgent: draft.isWithholdingAgent,
    withholdingPercentage: draft.isWithholdingAgent ? draft.withholdingPercentage : undefined,
  };
}
