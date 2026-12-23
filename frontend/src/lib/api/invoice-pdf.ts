import { env } from '@/config/env';
import { getActiveCompanyId } from '@/stores/company-store';

const API_URL = env.NEXT_PUBLIC_API_URL;

export function resolveSubscriptionInvoicePdfUrl(
  invoiceId: string,
  options: { admin?: boolean; apiUrl?: string } = {},
): string {
  const apiUrl = options.apiUrl ?? API_URL;
  const prefix = options.admin
    ? `/subscription-invoices/admin/${invoiceId}/pdf`
    : `/subscription-invoices/${invoiceId}/pdf`;
  return `${apiUrl.replace(/\/$/, '')}${prefix}`;
}

export async function downloadSubscriptionInvoicePdf(
  invoiceId: string,
  filename: string,
  options: { admin?: boolean } = {},
): Promise<void> {
  const headers: Record<string, string> = {};
  const token = localStorage.getItem('accessToken');
  const orgId = localStorage.getItem('currentOrgId');
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!options.admin && orgId) headers['x-organization-id'] = orgId;
  const companyId = getActiveCompanyId();
  if (!options.admin && companyId) headers['x-company-id'] = companyId;

  const response = await fetch(
    resolveSubscriptionInvoicePdfUrl(invoiceId, { admin: options.admin }),
    { headers },
  );
  if (!response.ok) {
    throw new Error('Failed to download invoice');
  }

  const blob = await response.blob();
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
}
