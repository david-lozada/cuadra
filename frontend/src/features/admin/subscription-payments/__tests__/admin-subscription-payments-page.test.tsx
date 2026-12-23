import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AdminSubscriptionPaymentsPage from '@/features/admin/subscription-payments/components/admin-subscription-payments-page';
import { TooltipProvider } from '@/components/ui/tooltip';
import { sileo } from 'sileo';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string, params?: Record<string, string>) =>
      params ? `${k}:${Object.values(params).join(',')}` : k,
  }),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

const toastUserFacingApiError = vi.fn();
vi.mock('@/lib/api/user-facing-api-error', () => ({
  toastUserFacingApiError: (...args: unknown[]) => toastUserFacingApiError(...args),
}));

const findAllAdmin = vi.fn();
const listAdminPlans = vi.fn();
const review = vi.fn();
vi.mock('@/features/billing/services/subscription-payment.service', () => ({
  subscriptionPaymentService: {
    findAllAdmin: (...args: unknown[]) => findAllAdmin(...args),
    listAdminPlans: (...args: unknown[]) => listAdminPlans(...args),
    review: (...args: unknown[]) => review(...args),
  },
}));

const openAdminSubscriptionProof = vi.fn().mockResolvedValue(undefined);
vi.mock('@/lib/api/proof', () => ({
  openAdminSubscriptionProof: (...args: unknown[]) => openAdminSubscriptionProof(...args),
}));

const downloadSubscriptionInvoicePdf = vi.fn().mockResolvedValue(undefined);
vi.mock('@/lib/api/invoice-pdf', () => ({
  downloadSubscriptionInvoicePdf: (...args: unknown[]) => downloadSubscriptionInvoicePdf(...args),
}));

const pendingPayment = {
  id: 'pay-1',
  organizationId: 'org-1',
  planId: 'plan-1',
  method: 'pago_movil' as const,
  amountUsd: 29,
  billingInterval: 'annual',
  status: 'pending' as const,
  bankId: '0134',
  phoneNumber: '04141234567',
  reference: 'REF-1',
  proofImage: '/api/uploads/proof.jpg',
  createdAt: '2026-12-01T00:00:00.000Z',
  plan: { id: 'plan-1', name: 'negocio', label: 'Negocio', amount: 2900 },
  organization: { id: 'org-1', name: 'Acme', slug: 'acme' },
};

const reviewedPayment = {
  ...pendingPayment,
  id: 'pay-2',
  status: 'rejected' as const,
  notes: 'Referencia ilegible',
  reviewedAt: '2026-12-02T00:00:00.000Z',
  reviewer: { id: 'admin-1', firstName: 'Ada', lastName: 'Admin' },
};

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <AdminSubscriptionPaymentsPage />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('AdminSubscriptionPaymentsPage', () => {
  beforeEach(() => {
    findAllAdmin.mockReset();
    listAdminPlans.mockReset();
    review.mockReset();
    toastUserFacingApiError.mockReset();
    openAdminSubscriptionProof.mockClear();
    vi.mocked(sileo.success).mockReset();
    findAllAdmin.mockImplementation(async (filters?: { status?: string }) => {
      if (filters?.status === 'pending') return [pendingPayment];
      return [pendingPayment, reviewedPayment];
    });
    listAdminPlans.mockResolvedValue([
      { id: 'plan-1', name: 'negocio', label: 'Negocio', amount: 2900 },
    ]);
    review.mockResolvedValue({ ...pendingPayment, status: 'approved' });
  });

  it('shows interval, payer details, translated status, and proof action', async () => {
    renderPage();

    expect((await screen.findAllByText('Acme')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('billing.annualShort').length).toBeGreaterThan(0);
    expect(screen.getAllByText('subscription.payment.status.pending').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/04141234567/).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /subscription.admin.viewProof/ }).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /subscription.admin.tabPending/ })).toBeInTheDocument();
  });

  it('shows the commercial receipt number and PDF download on approved payments', async () => {
    findAllAdmin.mockResolvedValue([
      {
        ...pendingPayment,
        status: 'approved',
        invoice: {
          id: 'inv-1',
          invoiceNumber: 'CUAD-2026-000001',
          status: 'ISSUED',
          documentType: 'COMMERCIAL_RECEIPT',
          issuedAt: '2026-12-01T00:00:00.000Z',
        },
        organization: {
          id: 'org-1',
          name: 'Acme',
          slug: 'acme',
          taxId: 'J-12345678-9',
          fiscalName: 'Acme C.A.',
        },
      },
    ]);

    const user = userEvent.setup();
    renderPage();
    await screen.findAllByText('Acme');
    await user.click(screen.getByRole('button', { name: 'subscription.admin.tabHistory' }));

    expect((await screen.findAllByText('CUAD-2026-000001')).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'billing.invoice.download' }).length).toBeGreaterThan(0);
    expect(screen.getAllByText('J-12345678-9').length).toBeGreaterThan(0);
  });

  it('reloads data when refresh is clicked even if the filter is already all', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findAllByText('Acme');
    expect(findAllAdmin).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'common.refresh' }));
    await waitFor(() => {
      expect(findAllAdmin).toHaveBeenCalledTimes(2);
    });
  });

  it('asks for confirmation before approving and sends rejection notes', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findAllByText('Acme');

    await user.click(screen.getAllByRole('button', { name: 'subscription.admin.approve' })[0]);
    expect(await screen.findByText('subscription.admin.approveTitle')).toBeInTheDocument();
    expect(review).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'common.cancel' }));
    await user.click(screen.getAllByRole('button', { name: 'subscription.admin.reject' })[0]);
    expect(await screen.findByText('subscription.admin.rejectTitle')).toBeInTheDocument();
    await user.type(screen.getByLabelText('subscription.admin.rejectReason'), 'Monto incorrecto');
    await user.click(screen.getAllByRole('button', { name: 'subscription.admin.reject' }).at(-1)!);

    await waitFor(() => {
      expect(review).toHaveBeenCalledWith('pay-1', {
        status: 'rejected',
        notes: 'Monto incorrecto',
      });
    });
  });

  it('loads history with reviewer details and applies date filters', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findAllByText('Acme');

    await user.click(screen.getByRole('button', { name: 'subscription.admin.tabHistory' }));
    expect((await screen.findAllByText('Ada Admin')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Referencia ilegible').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('subscription.admin.filter.dateFrom'), {
      target: { value: '2026-12-01' },
    });
    fireEvent.change(screen.getByLabelText('subscription.admin.filter.dateTo'), {
      target: { value: '2026-12-31' },
    });

    await waitFor(() => {
      expect(findAllAdmin).toHaveBeenCalledWith(
        expect.objectContaining({
          dateFrom: '2026-12-01',
          dateTo: '2026-12-31',
        }),
      );
    });

    await user.click(screen.getByRole('button', { name: 'subscription.admin.clearFilters' }));
    await waitFor(() => {
      expect(findAllAdmin).toHaveBeenCalledWith({});
    });
  });

  it('toasts and refreshes when a payment was already reviewed', async () => {
    const user = userEvent.setup();
    review.mockRejectedValue({
      response: {
        data: { error: { code: 'SUBSCRIPTION.ALREADY_REVIEWED', message: 'SUBSCRIPTION.ALREADY_REVIEWED' } },
      },
    });
    renderPage();
    await screen.findAllByText('Acme');

    await user.click(screen.getAllByRole('button', { name: 'subscription.admin.approve' })[0]);
    await user.click(screen.getAllByRole('button', { name: 'subscription.admin.approve' }).at(-1)!);

    await waitFor(() => {
      expect(toastUserFacingApiError).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(findAllAdmin.mock.calls.length).toBeGreaterThan(1);
    });
  });
});
