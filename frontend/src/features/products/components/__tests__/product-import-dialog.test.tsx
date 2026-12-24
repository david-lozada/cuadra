import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ProductImportDialog } from '@/features/products/components/product-import-dialog';
import { productService } from '@/features/products/services/product.service';

vi.mock('@/i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, tp: (k: string) => k, locale: 'es' }),
}));

vi.mock('@/hooks/use-plan-level', () => ({
  usePlanLevel: () => true,
}));

vi.mock('@/features/products/services/product.service', () => ({
  productService: {
    bulkImport: vi.fn(),
  },
}));

vi.mock('@/lib/sync/sync-engine', () => ({
  syncEngine: { pull: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

vi.stubGlobal('ResizeObserver', ResizeObserverStub);

describe('ProductImportDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens on the upload step with a template download action', () => {
    render(
      <ProductImportDialog open onOpenChange={vi.fn()} onImported={vi.fn()} />,
    );

    expect(screen.getByText('products.import.title')).toBeInTheDocument();
    expect(screen.getByText('products.import.downloadTemplate')).toBeInTheDocument();
    expect(screen.getByTestId('import-file-input')).toBeInTheDocument();
  });

  it('parses a CSV, shows mapping preview, and imports valid rows', async () => {
    vi.mocked(productService.bulkImport).mockResolvedValue({
      created: 1,
      updated: 0,
      skipped: 0,
      errors: [],
    });
    const onImported = vi.fn();

    render(
      <ProductImportDialog open onOpenChange={vi.fn()} onImported={onImported} />,
    );

    const csv = 'code,name,brand,category,costUsd,pvpUsd,minStock,initialStock\nCAF-001,Cafe,Fama,Bebidas,1.2,2.5,5,4\n';
    const file = new File([csv], 'productos.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByTestId('import-file-input'), {
      target: { files: [file] },
    });

    await waitFor(() => {
      expect(screen.getByText('products.import.mappingTitle')).toBeInTheDocument();
    });
    expect(screen.getByText('Cafe')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'products.import.start' }));

    await waitFor(() => {
      expect(productService.bulkImport).toHaveBeenCalledWith(
        expect.objectContaining({
          duplicateMode: 'skip',
          rows: [
            expect.objectContaining({
              code: 'CAF-001',
              name: 'Cafe',
              dollarPrice: 2.5,
              initialStock: 4,
            }),
          ],
        }),
      );
    });

    await waitFor(() => {
      expect(screen.getByText('products.import.summaryTitle')).toBeInTheDocument();
    });
    expect(onImported).toHaveBeenCalled();
  });
});
