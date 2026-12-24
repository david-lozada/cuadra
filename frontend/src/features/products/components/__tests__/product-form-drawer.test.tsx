import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ProductFormDrawer } from '@/features/products/components/product-form-drawer';
import { productService } from '@/features/products/services/product.service';

vi.mock('@/i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, tp: (k: string) => k, locale: 'es' }),
}));

vi.mock('@/hooks/use-plan-level', () => ({
  usePlanLevel: () => true,
}));

vi.mock('@/features/brands/services/brand.service', () => ({
  brandService: { create: vi.fn() },
}));

vi.mock('@/features/stocks/components/kardex-panel', () => ({
  KardexPanel: () => <div>kardex</div>,
}));

vi.mock('@/features/products/services/product.service', () => ({
  productService: {
    generateBarcode: vi.fn(),
  },
}));

vi.mock('@/lib/api/user-facing-api-error', () => ({
  userFacingApiError: vi.fn(),
}));

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

vi.stubGlobal('ResizeObserver', ResizeObserverStub);

const product = {
  id: '1',
  code: 'PROD-001',
  name: 'Cafe',
  price: 112.45,
  dollarPrice: 1,
  baseCost: 0.8,
  margin: 25,
  minStock: 5,
  available: true,
  stock: 4,
};

function renderDrawer(overrides?: Partial<Parameters<typeof ProductFormDrawer>[0]>) {
  return render(
    <ProductFormDrawer
      open
      product={product}
      categories={[]}
      brands={[]}
      taxes={[]}
      suppliers={[]}
      batches={[]}
      bcvRate={112.45}
      canEdit
      canDelete={false}
      canAssignBatch={false}
      saving={false}
      error=""
      onClose={vi.fn()}
      onSave={vi.fn()}
      onBrandCreated={vi.fn()}
      onPrintLabel={vi.fn()}
      {...overrides}
    />,
  );
}

describe('ProductFormDrawer barcode actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fills the code field from Generar and renders a barcode preview', async () => {
    vi.mocked(productService.generateBarcode).mockResolvedValue({
      code: '2001234567893',
      format: 'EAN13',
    });

    renderDrawer();

    fireEvent.click(screen.getByRole('button', { name: 'products.generateCode' }));

    await waitFor(() => {
      expect(screen.getByDisplayValue('2001234567893')).toBeInTheDocument();
    });
    expect(screen.getByTestId('barcode-svg')).toBeInTheDocument();
  });

  it('shows the print label action when a code is present', () => {
    const onPrintLabel = vi.fn();
    renderDrawer({ onPrintLabel });

    fireEvent.click(screen.getByRole('button', { name: 'products.labels.printOne' }));

    expect(onPrintLabel).toHaveBeenCalledWith(
      expect.objectContaining({ id: '1', code: 'PROD-001', name: 'Cafe' }),
    );
  });
});
