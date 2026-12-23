export interface BatchSupplierSummary {
  id: string;
  companyName: string;
}

export interface Batch {
  id: string;
  code: string;
  description?: string | null;
  invoiceNumber?: string | null;
  invoiceControlNumber?: string | null;
  invoiceDate?: string | null;
  supplierId?: string | null;
  supplier?: BatchSupplierSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBatchRequest {
  code: string;
  description?: string | null;
  invoiceNumber?: string | null;
  invoiceControlNumber?: string | null;
  invoiceDate?: string | null;
  supplierId?: string | null;
}

export interface UpdateBatchRequest {
  code?: string;
  description?: string | null;
  invoiceNumber?: string | null;
  invoiceControlNumber?: string | null;
  invoiceDate?: string | null;
  supplierId?: string | null;
}

/** Calendar YYYY-MM-DD without timezone shifting. */
export function toCalendarDateInput(value?: string | null): string {
  if (!value) return '';
  return value.slice(0, 10);
}
