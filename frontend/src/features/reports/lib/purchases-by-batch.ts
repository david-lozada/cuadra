export interface PurchasesByBatchRow {
  batch_id: string;
  batch_code: string;
  batch_description: string;
  invoice_number: string;
  invoice_control_number: string;
  invoice_date: string;
  supplier_name: string;
  product_code: string;
  product_name: string;
  quantity: number;
  total_cost: number;
}

export interface PurchasesByBatchGroup {
  batchId: string;
  batchCode: string;
  batchDescription: string;
  invoiceNumber: string;
  invoiceControlNumber: string;
  invoiceDate: string;
  supplierName: string;
  lines: PurchasesByBatchRow[];
  subtotal: number;
}

export function groupPurchasesByBatch(rows: Record<string, unknown>[]): {
  groups: PurchasesByBatchGroup[];
  grandTotal: number;
  totalQuantity: number;
} {
  const groups = new Map<string, PurchasesByBatchGroup>();

  for (const raw of rows) {
    const row: PurchasesByBatchRow = {
      batch_id: String(raw.batch_id ?? ''),
      batch_code: String(raw.batch_code ?? ''),
      batch_description: String(raw.batch_description ?? ''),
      invoice_number: String(raw.invoice_number ?? ''),
      invoice_control_number: String(raw.invoice_control_number ?? ''),
      invoice_date: String(raw.invoice_date ?? ''),
      supplier_name: String(raw.supplier_name ?? ''),
      product_code: String(raw.product_code ?? ''),
      product_name: String(raw.product_name ?? ''),
      quantity: Number(raw.quantity) || 0,
      total_cost: Number(raw.total_cost) || 0,
    };
    const existing = groups.get(row.batch_id);
    if (existing) {
      existing.lines.push(row);
      existing.subtotal += row.total_cost;
    } else {
      groups.set(row.batch_id, {
        batchId: row.batch_id,
        batchCode: row.batch_code,
        batchDescription: row.batch_description,
        invoiceNumber: row.invoice_number,
        invoiceControlNumber: row.invoice_control_number,
        invoiceDate: row.invoice_date,
        supplierName: row.supplier_name,
        lines: [row],
        subtotal: row.total_cost,
      });
    }
  }

  const list = Array.from(groups.values());
  return {
    groups: list,
    grandTotal: list.reduce((sum, group) => sum + group.subtotal, 0),
    totalQuantity: list.reduce(
      (sum, group) => sum + group.lines.reduce((lineSum, line) => lineSum + line.quantity, 0),
      0,
    ),
  };
}
