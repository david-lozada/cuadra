import { describe, expect, vi, beforeEach, it } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import StocksPage from '@/features/stocks/components/stocks-page';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
    locale: 'es',
  }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/lib/api/api-client', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: { data: [] } }),
    post: vi.fn().mockReturnValue(new Promise(() => {})),
  },
}));

vi.mock('@/features/categories/services/category.service', () => ({
  categoryService: { getAll: vi.fn().mockResolvedValue([{ id: 'c1', name: 'Bebidas' }]) },
}));

vi.mock('@/features/exchange-rates/services/exchange-rate.service', () => ({
  exchangeRateService: { getLatest: vi.fn().mockResolvedValue({ rateBcvUsd: 112.45 }) },
}));

vi.mock('@/features/products/services/product.service', () => ({
  productService: { update: vi.fn().mockResolvedValue({}) },
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/features/stocks/lib/apply-product-stock', () => ({
  applyProductStock: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/products/hooks/use-products', () => ({
  useProducts: vi.fn(),
}));

vi.mock('@/features/stocks/hooks/use-stocks', () => ({
  useStocks: vi.fn(),
}));

vi.mock('@/features/stocks/components/kardex-panel', () => ({
  KardexPanel: () => <div>kardex</div>,
}));

import { useAuth } from '@/providers/auth-provider';
import { useProducts } from '@/features/products/hooks/use-products';
import { useStocks } from '@/features/stocks/hooks/use-stocks';
import { productService } from '@/features/products/services/product.service';
import { applyProductStock } from '@/features/stocks/lib/apply-product-stock';
import { categoryService } from '@/features/categories/services/category.service';
import { exchangeRateService } from '@/features/exchange-rates/services/exchange-rate.service';

const mockUseAuth = vi.mocked(useAuth);
const mockUseProducts = vi.mocked(useProducts);
const mockUseStocks = vi.mocked(useStocks);

const sampleProducts = [
  {
    id: 'p1',
    code: 'CAF-0250',
    name: 'Café Fama',
    price: 398,
    dollarPrice: 3.54,
    baseCost: 2.77,
    margin: 27.6,
    minStock: 12,
    stock: 3,
    available: true,
    idCategory: 'c1',
    category: { id: 'c1', name: 'Bebidas' },
    tax: { id: 't1', name: 'IVA', percentage: 16 },
  },
  {
    id: 'p2',
    code: 'HAR-PAN1',
    name: 'Harina PAN',
    price: 165,
    dollarPrice: 1.47,
    minStock: 24,
    stock: 0,
    available: true,
    category: { id: 'c2', name: 'Víveres' },
  },
  {
    id: 'p3',
    code: 'ARR-MAR1',
    name: 'Arroz Mary',
    price: 168.5,
    dollarPrice: 1.5,
    minStock: 20,
    stock: 42,
    available: true,
    category: { id: 'c2', name: 'Víveres' },
  },
];

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StocksPage />
    </QueryClientProvider>,
  );
}

describe('StocksPage inventory table', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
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
    } as unknown as ReturnType<typeof useAuth>);
    mockUseProducts.mockReturnValue({
      items: sampleProducts,
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: vi.fn(), isPending: false },
    } as unknown as ReturnType<typeof useProducts>);
    mockUseStocks.mockReturnValue({
      items: [
        {
          id: 's1',
          idProduct: 'p1',
          existence: 3,
          available: true,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
          product: { id: 'p1', code: 'CAF-0250', name: 'Café Fama' },
        },
      ],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: vi.fn(), isPending: false },
    } as unknown as ReturnType<typeof useStocks>);
  });

  it('renders KPI counts and product rows', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('Café Fama').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('stocks.kpi.products')).toBeInTheDocument();
    expect(screen.getAllByText('Harina PAN').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Arroz Mary').length).toBeGreaterThan(0);
  });

  it('filters to out-of-stock products', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('Harina PAN').length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getByRole('button', { name: /stocks.filter.out/ }));
    expect(screen.getAllByText('Harina PAN').length).toBeGreaterThan(0);
    expect(screen.queryByText('Café Fama')).not.toBeInTheDocument();
    expect(screen.queryByText('Arroz Mary')).not.toBeInTheDocument();
  });

  it('opens the quick-edit drawer from a product row', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('Café Fama').length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getAllByText('Café Fama')[0]);
    await waitFor(() => {
      expect(screen.getByText('stocks.quickEdit')).toBeInTheDocument();
    });
    expect(screen.getByDisplayValue('Café Fama')).toBeDisabled();
    expect(screen.getByRole('link', { name: 'stocks.drawer.editInProducts' })).toHaveAttribute('href', '/products');
  });

  it('saves drawer stock changes through the atomic adjust helper', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('Café Fama').length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getAllByText('Café Fama')[0]);
    await waitFor(() => {
      expect(screen.getByText('stocks.drawer.save')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'stocks.field.currentStock +' }));
    fireEvent.change(screen.getByPlaceholderText('stocks.field.reason'), { target: { value: 'Conteo fisico' } });
    fireEvent.click(screen.getByRole('button', { name: 'stocks.drawer.save' }));
    await waitFor(() => {
      expect(applyProductStock).toHaveBeenCalledWith('p1', 4, 'Conteo fisico');
    });
    expect(productService.update).not.toHaveBeenCalled();
  });

  it('keeps inventory rows and KPIs when the categories query returns 403', async () => {
    vi.mocked(categoryService.getAll).mockRejectedValueOnce({
      response: {
        status: 403,
        data: { error: { code: 'HTTP_403', message: 'PLAN.UPGRADE_REQUIRED' } },
      },
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getAllByText('Café Fama').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('Harina PAN').length).toBeGreaterThan(0);
    expect(screen.getByText('stocks.kpi.products')).toBeInTheDocument();
    expect(screen.queryByText('stocks.error.load')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'stocks.categoryAll' })).not.toBeInTheDocument();
  });

  it('lets a basico manager record stock entries and save the inventory drawer', async () => {
    mockUseAuth.mockReturnValue({
      user: { role: { id: '2', name: 'Manager', slug: 'manager' } },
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
        role: 'manager',
      },
      effectiveRoleSlug: 'manager',
      systemRoleSlug: 'manager',
      login: vi.fn(),
      logout: vi.fn(),
      selectOrg: vi.fn(),
    } as unknown as ReturnType<typeof useAuth>);

    renderPage();
    await waitFor(() => {
      expect(screen.getAllByText('Café Fama').length).toBeGreaterThan(0);
    });

    expect(screen.queryByRole('button', { name: 'products.new' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'stocks.adjust' })).toBeInTheDocument();

    fireEvent.click(screen.getAllByText('Café Fama')[0]);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'stocks.drawer.save' })).toBeInTheDocument();
    });
    expect(screen.getByDisplayValue('Café Fama')).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'stocks.field.minStock +' }));
    fireEvent.click(screen.getByRole('button', { name: 'stocks.drawer.save' }));
    await waitFor(() => {
      expect(productService.update).toHaveBeenCalledWith('p1', { minStock: 13 });
    });
  });

  it('hides lote assignment on the basico stock adjustment form', async () => {
    mockUseAuth.mockReturnValue({
      user: { role: { id: '2', name: 'Manager', slug: 'manager' } },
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
        role: 'manager',
      },
      effectiveRoleSlug: 'manager',
      systemRoleSlug: 'manager',
      login: vi.fn(),
      logout: vi.fn(),
      selectOrg: vi.fn(),
    } as unknown as ReturnType<typeof useAuth>);

    renderPage();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'stocks.adjust' })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'stocks.adjust' }));
    await waitFor(() => {
      expect(screen.getByText('stocks.field.existence')).toBeInTheDocument();
    });
    expect(screen.queryByText('stocks.field.batch')).not.toBeInTheDocument();
  });

  it('submits Editar Entrada with Lote Ninguno without dropping Disponible', async () => {
    const updateMutate = vi.fn();
    mockUseStocks.mockReturnValue({
      items: [
        {
          id: 's-webcam',
          idProduct: 'p-webcam',
          idSupplier: 'sup-1',
          existence: 50,
          available: true,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
          product: { id: 'p-webcam', code: 'PROD-005', name: 'Webcam HD 1080p' },
          supplier: { id: 'sup-1', companyName: 'Distribuidora Nacional C.A.' },
        },
      ],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: updateMutate, isPending: false },
      remove: { mutate: vi.fn(), isPending: false },
    } as unknown as ReturnType<typeof useStocks>);

    renderPage();
    await waitFor(() => {
      expect(screen.getByText('stocks.entries')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('stocks.entries'));
    fireEvent.click(screen.getByRole('button', { name: 'common.edit' }));
    await waitFor(() => {
      expect(screen.getByText('stocks.edit')).toBeInTheDocument();
    });
    expect(screen.getByText('stocks.field.batch')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(updateMutate).toHaveBeenCalled();
    });
    expect(updateMutate.mock.calls[0][0]).toEqual({
      id: 's-webcam',
      data: {
        idProduct: 'p-webcam',
        idSupplier: 'sup-1',
        idBatch: null,
        existence: 50,
        available: true,
      },
    });
  });

  it('keeps inventory rows when the exchange-rate query fails', async () => {
    vi.mocked(exchangeRateService.getLatest).mockRejectedValueOnce(new Error('rate unavailable'));

    renderPage();

    await waitFor(() => {
      expect(screen.getAllByText('Café Fama').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('stocks.error.load')).not.toBeInTheDocument();
  });
});
