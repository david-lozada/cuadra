import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import CategoriesPage from '@/features/categories/components/categories-page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
    locale: 'es',
  }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({ effectiveRoleSlug: 'master', systemRoleSlug: 'master', currentOrg: null }),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/features/categories/hooks/use-categories', () => ({
  useCategories: () => ({
    items: [
      {
        id: 'c1',
        name: 'Bebidas',
        description: 'Refrescos',
        available: true,
        productCount: 3,
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'c2',
        name: 'Café',
        idParent: 'c1',
        parent: { id: 'c1', name: 'Bebidas' },
        available: true,
        productCount: 1,
        createdAt: '',
        updatedAt: '',
      },
    ],
    isLoading: false,
    create: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn(), isPending: false },
    remove: { mutate: vi.fn(), isPending: false },
  }),
}));

vi.mock('@/features/brands/hooks/use-brands', () => ({
  useBrands: () => ({
    items: [{ id: 'b1', name: 'Mavesa', available: true, productCount: 2, createdAt: '', updatedAt: '' }],
    isLoading: false,
    create: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn(), isPending: false },
    remove: { mutate: vi.fn(), isPending: false },
  }),
}));

vi.mock('@/features/taxes/hooks/use-taxes', () => ({
  useTaxes: () => ({
    items: [{ id: 't1', name: 'IVA 16%', percentage: 16, formula: 'base * 0.16', createdAt: '', updatedAt: '' }],
    isLoading: false,
    create: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn(), isPending: false },
    remove: { mutate: vi.fn(), isPending: false },
  }),
}));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <CategoriesPage />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('CategoriesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders hierarchy, brand panel, and tax panel', () => {
    renderPage();
    expect(screen.getAllByText('Bebidas').length).toBeGreaterThan(0);
    expect(screen.getByText('Café')).toBeInTheDocument();
    expect(screen.getByText('Mavesa')).toBeInTheDocument();
    expect(screen.getByText('IVA 16%')).toBeInTheDocument();
    expect(screen.getByText('categories.new')).toBeInTheDocument();
  });
});
