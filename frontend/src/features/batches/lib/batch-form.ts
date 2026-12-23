export interface BatchFormState {
  code: string;
  description: string;
  supplierId?: string;
  supplierLabel?: string;
  invoiceNumber: string;
  invoiceControlNumber: string;
  invoiceDate: string;
}

export const emptyBatchForm = (): BatchFormState => ({
  code: '',
  description: '',
  supplierId: undefined,
  supplierLabel: undefined,
  invoiceNumber: '',
  invoiceControlNumber: '',
  invoiceDate: '',
});
