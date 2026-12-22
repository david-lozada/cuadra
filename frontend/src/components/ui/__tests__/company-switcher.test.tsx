import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CompanySwitcher } from '@/components/ui/company-switcher';
import { useCompanyStore } from '@/stores/company-store';

const invalidate = vi.fn().mockResolvedValue(undefined);
const onCompanySwitch = vi.fn().mockResolvedValue(undefined);

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
  }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({ currentOrg: { id: 'org-1', name: 'Org' } }),
}));

vi.mock('@/lib/sync/hooks/use-pos-nav-lock', () => ({
  usePosNavLock: () => ({ lockNav: false }),
}));

vi.mock('@/lib/api/api-client', () => ({
  default: {
    get: vi.fn().mockResolvedValue({
      data: {
        data: [
          { id: 'co-a', name: 'Empresa A', taxId: 'J-1', isDefault: true },
          { id: 'co-b', name: 'Empresa B', taxId: 'J-2', isDefault: false },
        ],
      },
    }),
  },
}));

vi.mock('@/lib/company/invalidate-company-queries', () => ({
  invalidateCompanyScopedQueries: (...args: unknown[]) => invalidate(...args),
}));

vi.mock('@/lib/sync/sync-engine', () => ({
  syncEngine: { onCompanySwitch: () => onCompanySwitch() },
}));

function renderSwitcher(collapsed = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <CompanySwitcher collapsed={collapsed} />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('CompanySwitcher', () => {
  beforeEach(() => {
    localStorage.clear();
    useCompanyStore.getState().reset();
    invalidate.mockClear();
    onCompanySwitch.mockClear();
  });

  it('renders a compact pill with only the active company name', async () => {
    renderSwitcher();
    expect(await screen.findByText('Empresa A')).toBeInTheDocument();
    expect(screen.queryByText('nav.company')).not.toBeInTheDocument();
    expect(screen.queryByText('Empresa B')).not.toBeInTheDocument();
  });

  it('opens a compact list of assigned companies and switches', async () => {
    const user = userEvent.setup();
    renderSwitcher();
    await screen.findByText('Empresa A');
    await user.click(screen.getByRole('button', { name: 'Empresa A' }));
    await user.click(await screen.findByText('Empresa B'));
    await waitFor(() => {
      expect(useCompanyStore.getState().currentCompanyId).toBe('co-b');
    });
    expect(invalidate).toHaveBeenCalled();
    expect(onCompanySwitch).toHaveBeenCalled();
    expect(localStorage.getItem('currentCompanyId')).toBe('co-b');
  });

  it('renders a collapsed icon button for the active company', async () => {
    renderSwitcher(true);
    const button = await screen.findByRole('button', { name: 'Empresa A' });
    expect(button).toBeInTheDocument();
    expect(screen.queryByText('Empresa A')).not.toBeInTheDocument();
  });
});
