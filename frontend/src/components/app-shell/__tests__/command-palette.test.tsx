import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Sparkles, ShoppingCart } from 'lucide-react';
import { I18nProvider } from '@/i18n';
import { CommandPalette } from '../command-palette';
import type { NavGroup } from '@/config/navigation.config';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/lib/api/api-client', () => ({
  default: { get: vi.fn() },
}));

vi.mock('@/features/customers/services/customer.service', () => ({
  customerService: { getAll: vi.fn() },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: ReactNode; open: boolean }) =>
    open ? <div>{children}</div> : null,
  DialogContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

const posOnly: NavGroup[] = [
  {
    key: 'operaciones',
    items: [
      {
        key: 'pos',
        label: 'nav.pos',
        icon: ShoppingCart,
        path: '/pos',
        minLevel: 40,
      },
    ],
  },
];

const withAssistant: NavGroup[] = [
  {
    key: 'main',
    items: [
      {
        key: 'assistant',
        label: 'nav.assistant',
        icon: Sparkles,
        path: '/assistant',
        minLevel: 60,
        requiredPlan: 'profesional',
      },
    ],
  },
  ...posOnly,
];

function renderPalette(groups: NavGroup[]) {
  return render(
    <I18nProvider>
      <CommandPalette open onOpenChange={vi.fn()} groups={groups} canOpenPos />
    </I18nProvider>,
  );
}

describe('CommandPalette assistant action', () => {
  it('hides Preguntar when assistant is not in the visible navigation', () => {
    renderPalette(posOnly);

    expect(screen.queryByText('Preguntar')).not.toBeInTheDocument();
    expect(screen.getByText('Abrir POS')).toBeInTheDocument();
  });

  it('shows Preguntar when assistant is allowed by role and plan', () => {
    renderPalette(withAssistant);

    expect(screen.getAllByText('Preguntar').length).toBeGreaterThan(0);
  });
});
