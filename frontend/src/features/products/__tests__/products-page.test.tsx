import { describe, expect, vi, beforeEach, it } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import ProductsPage from '@/features/products/components/products-page';

vi.mock('@/i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, tp: (k: string) => k, locale: 'es' }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/features/categories/services/category.service', () => ({
  categoryService: { getAll: vi.fn().mockResolvedValue([{ id: 'c1', name: 'Bebidas' }]) },
}));

vi.mock('@/features/brands/services/brand.service', () => ({
  brandService: {
    getAll: vi.fn().mockResolvedValue([{ id: 'b1', name: 'Fama de América' }]),
    create: vi.fn(),
  },
}));

vi.mock('@/features/taxes/services/tax.service', () => ({
  taxService: { getAll: vi.fn().mockResolvedValue([{ id: 't1', name: 'IVA', percentage: 16 }]) },
}));

vi.mock('@/features/suppliers/services/supplier.service', () => ({
  supplierService: { getAll: vi.fn().mockResolvedValue([{ id: 's1', companyName: 'Prov' }]) },
}));

vi.mock('@/features/batches/services/batch.service', () => ({
  batchService: { getAll: vi.fn().mockResolvedValue([{ id: 'bch1', code: 'L-01' }]) },
}));

vi.mock('@/features/exchange-rates/services/exchange-rate.service', () => ({
  exchangeRateService: { getLatest: vi.fn().mockResolvedValue({ rateBcvUsd: 112.45 }) },
}));

vi.mock('@/features/products/services/product.service', () => ({
  productService: {
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn().mockResolvedValue(undefined),
    generateBarcode: vi.fn().mockResolvedValue({ code: '2001234567893', format: 'EAN13' }),
    bulkImport: vi.fn(),
  },
}));

vi.mock('@/lib/sync/sync-engine', () => ({
  syncEngine: { pull: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('@/features/stocks/components/kardex-panel', () => ({
  KardexPanel: () => <div>kardex</div>,
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

vi.mock('@/features/products/hooks/use-products', () => ({
  useProducts: vi.fn(),
}));

import { useAuth } from '@/providers/auth-provider';
import { useProducts } from '@/features/products/hooks/use-products';
import { productService } from '@/features/products/services/product.service';
import { categoryService } from '@/features/categories/services/category.service';
import { brandService } from '@/features/brands/services/brand.service';
import { taxService } from '@/features/taxes/services/tax.service';
import { sileo } from 'sileo';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

vi.stubGlobal('ResizeObserver', ResizeObserverStub);

const mockUseAuth = vi.mocked(useAuth);
const mockUseProducts = vi.mocked(useProducts);

const sampleProducts = [
  {
    id: '1',
    code: 'P001',
    name: 'Product 1',
    price: 100,
    dollarPrice: 10,
    baseCost: 8,
    margin: 25,
    minStock: 12,
    available: true,
    stock: 3,
    idCategory: 'c1',
    category: { id: 'c1', name: 'Bebidas' },
    brand: { id: 'b1', name: 'Fama de América' },
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
  },
  {
    id: '2',
    code: 'P002',
    name: 'Product 2',
    price: 200,
    dollarPrice: 20,
    baseCost: 16,
    margin: 15,
    minStock: 5,
    available: true,
    stock: 30,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
  },
];

function mockMasterRole() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (mockUseAuth as any).mockReturnValue({
    user: { role: { id: '1', name: 'Master', slug: 'master' } },
    token: 'token',
    isAuthenticated: true,
    isLoading: false,
    organizations: [],
    currentOrg: null,
    effectiveRoleSlug: 'master',
    systemRoleSlug: 'master',
    login: vi.fn(),
    logout: vi.fn(),
    selectOrg: vi.fn(),
  });
}

function mockBasicoPlan(role: 'manager' | 'employee' | 'executive') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (mockUseAuth as any).mockReturnValue({
    user: { role: { id: '2', name: role, slug: role } },
    token: 'token',
    isAuthenticated: true,
    isLoading: false,
    organizations: [],
    currentOrg: {
      id: 'org-1',
      name: 'Bodega',
      slug: 'bodega',
      plan: { name: 'basico', label: 'Básico', features: '[]' },
      subscriptionStatus: 'active',
      subscriptionExpiresAt: null,
      role,
    },
    effectiveRoleSlug: role,
    systemRoleSlug: role,
    login: vi.fn(),
    logout: vi.fn(),
    selectOrg: vi.fn(),
  });
}

function mockProductsLoaded(overrides?: Partial<ReturnType<typeof useProducts>>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const value: any = {
    items: sampleProducts,
    isLoading: false,
    create: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn(), isPending: false },
    remove: { mutate: vi.fn(), isPending: false },
    ...overrides,
  };
  mockUseProducts.mockReturnValue(value);
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <ProductsPage />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('ProductsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMasterRole();
    mockProductsLoaded();
  });

  it('renders catalog table with products and KPI strip', async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getAllByText('Product 1').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Product 2').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('products.kpi.total')).toBeInTheDocument();
    expect(screen.getByText('products.kpi.active')).toBeInTheDocument();
    expect(screen.getByText('products.kpi.avgMargin')).toBeInTheDocument();
    expect(screen.getByText('products.kpi.lowStock')).toBeInTheDocument();
  });

  it('shows loading skeleton while fetching', () => {
    mockProductsLoaded({ items: [], isLoading: true });

    renderPage();

    expect(screen.queryByText('Product 1')).not.toBeInTheDocument();
    expect(screen.queryByText('Product 2')).not.toBeInTheDocument();
  });

  it('opens the create drawer from the new product button', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'products.new' }));

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getAllByText('products.new').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText('products.field.initialStock')).toBeInTheDocument();
  });

  it('shows a read-only stock value and a link to inventory when editing', async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getAllByText('Product 1').length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getAllByText('Product 1')[0]);

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'products.field.adjustInInventory' })).toHaveAttribute(
        'href',
        '/stocks?productId=1',
      );
    });
  });

  it('shows the bulk action bar when a row is selected', async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getAllByText('Product 1').length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getAllByRole('checkbox', { name: 'products.selectProduct' })[0]);

    await waitFor(() => {
      expect(screen.getByText('products.bulk.category')).toBeInTheDocument();
      expect(screen.getByText('products.bulk.margin')).toBeInTheDocument();
    });
  });

  it('deletes a product after confirm', async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'common.delete' }).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'common.delete' })[0]);

    await waitFor(() => {
      expect(screen.getByText('products.delete')).toBeInTheDocument();
    });

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'common.delete' }));

    await waitFor(() => {
      expect(productService.delete).toHaveBeenCalledWith('1');
    });
  });

  it('still renders products when categories, brands, or taxes return 403', async () => {
    const planError = {
      response: {
        status: 403,
        data: { error: { code: 'HTTP_403', message: 'PLAN.UPGRADE_REQUIRED' } },
      },
    };
    vi.mocked(categoryService.getAll).mockRejectedValueOnce(planError);
    vi.mocked(brandService.getAll).mockRejectedValueOnce(planError);
    vi.mocked(taxService.getAll).mockRejectedValueOnce(planError);

    renderPage();

    await waitFor(() => {
      expect(screen.getAllByText('Product 1').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Product 2').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('products.error.load')).not.toBeInTheDocument();
  });

  it('lets a basico manager create and edit products while keeping CSV export', async () => {
    mockBasicoPlan('manager');
    renderPage();

    await waitFor(() => {
      expect(screen.getAllByText('Product 1').length).toBeGreaterThan(0);
    });

    expect(screen.getByTestId('create-btn')).toBeInTheDocument();
    expect(screen.getAllByTestId('edit-btn').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('delete-btn')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'products.export' })).toBeInTheDocument();
    expect(screen.getByTestId('import-btn')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('create-btn'));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });

  it('lets a basico executive deactivate products', async () => {
    mockBasicoPlan('executive');
    renderPage();

    await waitFor(() => {
      expect(screen.getAllByTestId('delete-btn').length).toBeGreaterThan(0);
    });
  });

  it('hides product mutation controls for a basico employee', async () => {
    mockBasicoPlan('employee');
    renderPage();

    await waitFor(() => {
      expect(screen.getAllByText('Product 1').length).toBeGreaterThan(0);
    });

    expect(screen.queryByTestId('create-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('edit-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('delete-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('import-btn')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'products.export' })).toBeInTheDocument();
  });

  it('shows a warning toast instead of a raw PLAN key when bulk margin update is plan-gated', async () => {
    vi.mocked(productService.update).mockRejectedValue({
      response: {
        status: 403,
        data: { error: { code: 'HTTP_403', message: 'PLAN.UPGRADE_REQUIRED' } },
      },
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getAllByText('Product 1').length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getAllByRole('checkbox', { name: 'products.selectProduct' })[0]);

    await waitFor(() => {
      expect(screen.getByText('products.bulk.margin')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('products.bulk.margin'));

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(sileo.warning).toHaveBeenCalledWith({
        description: 'Esta acción requiere un plan superior. Actualiza tu plan para continuar.',
      });
    });
    expect(screen.queryByText('PLAN.UPGRADE_REQUIRED')).not.toBeInTheDocument();
    expect(sileo.error).not.toHaveBeenCalled();
  });
});
