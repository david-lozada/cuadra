import { describe, expect, vi, beforeEach, it } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import PurchaseOrdersPage from '@/features/purchase-orders/components/purchase-orders-page';
import { PurchaseOrderStatus } from '@/features/purchase-orders/models/purchase-order.model';

vi.mock('@/i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, tp: (k: string) => k, locale: 'es' }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/features/suppliers/services/supplier.service', () => ({
  supplierService: { getAll: vi.fn().mockResolvedValue([{ id: 's1', companyName: 'Distribuidora Polar C.A.', taxId: 'J-00041312-6' }]) },
}));

vi.mock('@/features/products/services/product.service', () => ({
  productService: { getAll: vi.fn().mockResolvedValue([{ id: 'p1', name: 'Harina', code: '7591', price: 9.85, dollarPrice: 9.85, tax: { percentage: 0 } }]) },
}));

vi.mock('@/features/companies/services/company.service', () => ({
  companyService: { getAll: vi.fn().mockResolvedValue([{ id: 'c1', isWithholdingAgent: true, withholdingPercentage: 75 }]) },
}));

vi.mock('@/features/exchange-rates/services/exchange-rate.service', () => ({
  exchangeRateService: {
    getAll: vi.fn().mockResolvedValue([{ id: 'e1', date: '2026-12-21', rateBcvUsd: 112.45 }]),
    getLatest: vi.fn().mockResolvedValue({ rateBcvUsd: 112.45 }),
  },
}));

vi.mock('@/features/purchase-orders/services/purchase-order.service', () => ({
  purchaseOrderService: {
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    receive: vi.fn(),
  },
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/purchase-orders/hooks/use-purchase-orders', () => ({
  usePurchaseOrders: vi.fn(),
}));

import { useAuth } from '@/providers/auth-provider';
import { usePurchaseOrders } from '@/features/purchase-orders/hooks/use-purchase-orders';
import { purchaseOrderService } from '@/features/purchase-orders/services/purchase-order.service';

const mockUseAuth = vi.mocked(useAuth);
const mockUsePurchaseOrders = vi.mocked(usePurchaseOrders);
const mockGetById = vi.mocked(purchaseOrderService.getById);

const sampleOrders = [
  {
    id: 'po-1',
    idSupplier: 's1',
    code: 'OC-0042',
    date: '2026-12-21',
    amount: 150404.12,
    amountUsd: 1337.52,
    status: PurchaseOrderStatus.ISSUED,
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    version: 1,
    supplier: { id: 's1', companyName: 'Distribuidora Polar C.A.', taxId: 'J-00041312-6' },
    details: [{ id: 'd1', idProduct: 'p1', quantity: 144, receivedQuantity: 0, unitPriceUsd: 9.85, subtotalUsd: 1418.4, product: { id: 'p1', code: '7591', name: 'Harina' } }],
  },
  {
    id: 'po-2',
    idSupplier: 's1',
    code: 'OC-0040',
    date: '2026-12-18',
    amount: 35843.44,
    amountUsd: 318.75,
    status: PurchaseOrderStatus.DRAFT,
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    version: 1,
    supplier: { id: 's1', companyName: 'Café Fama de América C.A.', taxId: 'J-00028745-1' },
    details: [{ id: 'd2', idProduct: 'p1', quantity: 60, receivedQuantity: 0 }],
  },
];

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <PurchaseOrdersPage />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('PurchaseOrdersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (mockUseAuth as unknown as { mockReturnValue: (value: unknown) => void }).mockReturnValue({
      effectiveRoleSlug: 'master',
      systemRoleSlug: 'master',
      currentOrg: null,
    });
    (mockUsePurchaseOrders as unknown as { mockReturnValue: (value: unknown) => void }).mockReturnValue({
      items: sampleOrders,
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: vi.fn(), isPending: false },
    });
    mockGetById.mockImplementation(async (id: string) => sampleOrders.find((row) => row.id === id)!);
  });

  it('renders KPI strip, filters and dense order rows', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('OC-0042').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('purchaseOrders.kpi.month')).toBeInTheDocument();
    expect(screen.getByText('purchaseOrders.kpi.pending')).toBeInTheDocument();
    expect(screen.getByText('purchaseOrders.kpi.drafts')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('purchaseOrders.searchPlaceholder')).toBeInTheDocument();
    expect(screen.getAllByText('Café Fama de América C.A.').length).toBeGreaterThan(0);
  });

  it('opens the create drawer from the new order button', async () => {
    renderPage();
    fireEvent.click(screen.getByTestId('create-btn'));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });

  it('shows a Negocio upgrade banner and hides create on the Básico plan', async () => {
    (mockUseAuth as unknown as { mockReturnValue: (value: unknown) => void }).mockReturnValue({
      effectiveRoleSlug: 'manager',
      systemRoleSlug: 'employee',
      currentOrg: { plan: { name: 'basico' } },
    });
    (mockUsePurchaseOrders as unknown as { mockReturnValue: (value: unknown) => void }).mockReturnValue({
      items: [],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: vi.fn(), isPending: false },
    });

    renderPage();

    expect(screen.getByText('plan.readonly.purchaseOrders')).toBeInTheDocument();
    expect(screen.queryByTestId('create-btn')).not.toBeInTheDocument();
    expect(screen.getByText('purchaseOrders.emptyHintReadonly')).toBeInTheDocument();
    expect(screen.queryByText('purchaseOrders.emptyHint')).not.toBeInTheDocument();
  });

  it('opens the detail drawer when a row is selected', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('OC-0042').length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getAllByText('OC-0042')[0]);
    await waitFor(() => {
      expect(mockGetById).toHaveBeenCalledWith('po-1');
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });
});
