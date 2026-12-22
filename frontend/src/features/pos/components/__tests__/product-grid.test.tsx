import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductGrid } from '../product-grid';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
  }),
}));

const { mockProducts, mockCategories } = vi.hoisted(() => ({
  mockProducts: vi.fn(),
  mockCategories: vi.fn(),
}));

vi.mock('@/lib/sync/db', () => ({
  localDb: {
    products: { toArray: mockProducts },
    categories: { toArray: mockCategories },
  },
}));

vi.mock('@/lib/sync/sync-engine', () => ({
  syncEngine: {
    on: () => {
      const unsubscribe = () => undefined;
      return unsubscribe;
    },
  },
}));

const products = [
  {
    id: 'p1',
    organizationId: 'org-1',
    name: 'Arroz Mary Premium',
    price: 168.5,
    priceUsd: 1.5,
    stock: 42,
    margin: 20,
    categoryId: 'c1',
    code: 'ARR-1',
    updatedAt: '2024-01-01T00:00:00.000Z',
  },
  {
    id: 'p2',
    organizationId: 'org-1',
    name: 'Coca-Cola 2L',
    price: 215,
    priceUsd: 1.91,
    stock: 36,
    margin: 20,
    categoryId: 'c2',
    code: 'BEB-1',
    updatedAt: '2024-01-01T00:00:00.000Z',
  },
];

describe('ProductGrid', () => {
  beforeEach(() => {
    mockProducts.mockResolvedValue(products);
    mockCategories.mockResolvedValue([
      { id: 'c1', name: 'Víveres' },
      { id: 'c2', name: 'Bebidas' },
    ]);
  });

  it('renders category chips from real product categories and filters the grid', async () => {
    const user = userEvent.setup();
    render(<ProductGrid onAddToCart={vi.fn()} exchangeRate={112.45} />);

    await waitFor(() => {
      expect(screen.getByText('Arroz Mary Premium')).toBeInTheDocument();
    });
    expect(screen.getByText('Coca-Cola 2L')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Víveres/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Bebidas/ }));
    expect(screen.queryByText('Arroz Mary Premium')).not.toBeInTheDocument();
    expect(screen.getByText('Coca-Cola 2L')).toBeInTheDocument();
  });

  it('filters products by instant search query', async () => {
    const user = userEvent.setup();
    render(<ProductGrid onAddToCart={vi.fn()} exchangeRate={112.45} />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText('pos.searchScan')).toBeInTheDocument();
    });

    await user.type(screen.getByPlaceholderText('pos.searchScan'), 'coca');
    expect(screen.queryByText('Arroz Mary Premium')).not.toBeInTheDocument();
    expect(screen.getByText('Coca-Cola 2L')).toBeInTheDocument();
  });
});
