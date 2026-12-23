import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import BatchesPage from '@/features/batches/components/batches-page';

const createMutate = vi.fn();
const updateMutate = vi.fn();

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
  useAuth: () => ({
    effectiveRoleSlug: 'master',
    systemRoleSlug: 'master',
    currentOrg: { plan: { name: 'negocio' } },
  }),
}));

vi.mock('@/hooks/use-plan-level', () => ({
  usePlanLevel: () => true,
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/api/api-client', () => ({
  default: {
    get: vi.fn().mockResolvedValue({
      data: { data: [{ id: 's1', companyName: 'Distribuidora Polar C.A.' }] },
    }),
  },
}));

vi.mock('@/features/batches/hooks/use-batches', () => ({
  useBatches: () => ({
    items: [
      {
        id: 'b1',
        code: 'L-001',
        description: 'Harina',
        invoiceNumber: 'F-100',
        invoiceControlNumber: '00-000123',
        invoiceDate: '2026-12-15',
        supplierId: 's1',
        supplier: { id: 's1', companyName: 'Distribuidora Polar C.A.' },
        createdAt: '',
        updatedAt: '',
      },
    ],
    isLoading: false,
    create: { mutate: createMutate, isPending: false },
    update: { mutate: updateMutate, isPending: false },
    remove: { mutate: vi.fn(), isPending: false },
  }),
}));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <BatchesPage />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('BatchesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('muestra proveedor y factura en la tabla', () => {
    renderPage();
    expect(screen.getByText('L-001')).toBeInTheDocument();
    expect(screen.getByText('Distribuidora Polar C.A.')).toBeInTheDocument();
    expect(screen.getByText('F-100 · 00-000123')).toBeInTheDocument();
  });

  it('crea un lote con los campos opcionales de factura y proveedor', async () => {
    renderPage();
    fireEvent.click(screen.getByText('batches.new'));
    fireEvent.change(screen.getByLabelText('batches.field.code'), { target: { value: 'L-002' } });
    fireEvent.change(screen.getByLabelText(/batches.field.invoiceNumber/), { target: { value: 'F-200' } });
    fireEvent.change(screen.getByLabelText(/batches.field.invoiceControlNumber/), {
      target: { value: '00-000999' },
    });
    fireEvent.change(screen.getByLabelText(/batches.field.invoiceDate/), { target: { value: '2026-12-20' } });
    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => {
      expect(createMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'L-002',
          invoiceNumber: 'F-200',
          invoiceControlNumber: '00-000999',
          invoiceDate: '2026-12-20',
          supplierId: null,
        }),
        expect.any(Object),
      );
    });
  });

  it('prellena y permite limpiar factura, control, fecha y proveedor al editar', async () => {
    renderPage();
    fireEvent.click(screen.getByLabelText('common.edit'));

    expect(screen.getByLabelText(/batches.field.invoiceNumber/)).toHaveValue('F-100');
    expect(screen.getByLabelText(/batches.field.invoiceControlNumber/)).toHaveValue('00-000123');
    expect(screen.getByLabelText(/batches.field.invoiceDate/)).toHaveValue('2026-12-15');
    expect(screen.getAllByText('Distribuidora Polar C.A.').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/batches.field.invoiceNumber/), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/batches.field.invoiceControlNumber/), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/batches.field.invoiceDate/), { target: { value: '' } });
    fireEvent.click(screen.getByLabelText('common.none'));
    fireEvent.click(screen.getByText('categories.saveChanges'));

    await waitFor(() => {
      expect(updateMutate).toHaveBeenCalledWith(
        {
          id: 'b1',
          data: expect.objectContaining({
            invoiceNumber: null,
            invoiceControlNumber: null,
            invoiceDate: null,
            supplierId: null,
          }),
        },
        expect.any(Object),
      );
    });
  });
});
