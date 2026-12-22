import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductCard } from '../product-card';
import type { LocalProduct } from '@/lib/sync/db';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
  }),
}));

const product = (overrides: Partial<LocalProduct> = {}): LocalProduct => ({
  id: 'p1',
  organizationId: 'org-1',
  name: 'Arroz Mary Premium',
  price: 168.5,
  priceUsd: 1.5,
  stock: 42,
  margin: 20,
  categoryId: 'cat-1',
  updatedAt: '2024-01-01T00:00:00.000Z',
  ...overrides,
});

describe('ProductCard', () => {
  it('shows name, bolivar price, dollar reference, and stock badge', () => {
    render(
      <ProductCard
        product={product()}
        categoryName="Víveres"
        exchangeRate={112.45}
        onAdd={vi.fn()}
      />,
    );

    expect(screen.getByText('Arroz Mary Premium')).toBeInTheDocument();
    expect(screen.getByText('Bs. 168,68')).toBeInTheDocument();
    expect(screen.getByText('$ 1.50')).toBeInTheDocument();
    expect(screen.getByText('pos.stock.units')).toBeInTheDocument();
  });

  it('marks out-of-stock products and does not add them', async () => {
    const onAdd = vi.fn();
    const user = userEvent.setup();
    render(
      <ProductCard
        product={product({ stock: 0 })}
        categoryName="Víveres"
        exchangeRate={112.45}
        onAdd={onAdd}
      />,
    );

    expect(screen.getByText('pos.stock.outOfStock')).toBeInTheDocument();
    await user.click(screen.getByRole('button'));
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('adds in-stock products on click', async () => {
    const onAdd = vi.fn();
    const user = userEvent.setup();
    const item = product();
    render(
      <ProductCard
        product={item}
        categoryName="Víveres"
        exchangeRate={112.45}
        onAdd={onAdd}
      />,
    );

    await user.click(screen.getByRole('button'));
    expect(onAdd).toHaveBeenCalledWith(item);
  });
});
