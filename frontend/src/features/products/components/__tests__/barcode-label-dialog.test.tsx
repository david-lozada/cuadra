import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { BarcodeLabelDialog } from '@/features/products/components/barcode-label-dialog';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string, params?: Record<string, string>) => `${k}:${params?.count ?? params?.name ?? ''}`,
    locale: 'es',
  }),
}));

vi.mock('sileo', () => ({
  sileo: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const products = [
  {
    id: '1',
    code: 'PROD-001',
    name: 'Cafe molido',
    price: 224.9,
    dollarPrice: 2,
  },
  {
    id: '2',
    code: '5901234123457',
    name: 'Azucar',
    price: 112.45,
    dollarPrice: 1,
  },
];

describe('BarcodeLabelDialog', () => {
  it('renders labels, toggles name and price, and updates copy counts', () => {
    render(<BarcodeLabelDialog open products={[products[0]]} bcvRate={112.45} onClose={vi.fn()} />);

    expect(screen.getByTestId('barcode-label-dialog')).toBeInTheDocument();
    expect(screen.getAllByText('Cafe molido').length).toBeGreaterThan(0);
    expect(screen.getByTestId('barcode-label-preview')).toBeInTheDocument();
    expect(screen.getAllByTestId('barcode-sticker-name').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByLabelText('products.labels.showName'));
    expect(screen.queryByTestId('barcode-sticker-name')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('products.labels.showName'));
    expect(screen.getAllByTestId('barcode-sticker-name').length).toBeGreaterThan(0);

    const copies = screen.getByLabelText('products.labels.copiesFor:Cafe molido');
    fireEvent.change(copies, { target: { value: '3' } });
    expect(screen.getByTestId('barcode-label-total')).toHaveTextContent('products.labels.total:3');
  });

  it('lists every selected product in bulk mode', () => {
    render(<BarcodeLabelDialog open products={products} bcvRate={112.45} onClose={vi.fn()} />);

    expect(screen.getAllByText('Azucar').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Cafe molido').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('products.labels.applyAll')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('products.labels.applyAll'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'products.labels.apply' }));

    expect(screen.getByTestId('barcode-label-total')).toHaveTextContent('products.labels.total:4');
  });
});
