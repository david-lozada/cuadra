import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppHeader } from '../app-header';

function renderHeader(canOpenPos: boolean) {
  return render(
    <TooltipProvider>
      <AppHeader
        pageTitle="Dashboard"
        canOpenPos={canOpenPos}
        onOpenSearch={() => undefined}
      />
    </TooltipProvider>,
  );
}

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tp: (key: string, params: Record<string, string>) => `${key}:${params.name ?? ''}`,
  }),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/lib/sync/hooks/use-pos-nav-lock', () => ({
  usePosNavLock: () => ({ lockNav: false }),
}));

vi.mock('@/lib/sync/hooks/use-sync-status', () => ({
  useSyncStatus: () => ({ isOnline: true, pendingCount: 0, syncStatus: 'idle' }),
}));

vi.mock('../bcv-rate-pill', () => ({
  BcvRatePill: () => <div>bcv-pill</div>,
}));

vi.mock('../command-palette', () => ({
  CommandPalette: () => <button type="button">shell.searchPlaceholder</button>,
  CommandSearchTrigger: () => <button type="button">shell.searchPlaceholder</button>,
}));

describe('AppHeader', () => {
  it('shows breadcrumbs, search, BCV pill, and Abrir POS when the role can use POS', () => {
    renderHeader(true);

    expect(screen.getByText('shell.home')).toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('shell.searchPlaceholder')).toBeInTheDocument();
    expect(screen.getByText('bcv-pill')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'shell.openPos' })).toHaveAttribute('href', '/pos');
  });

  it('hides Abrir POS when the role cannot use POS', () => {
    renderHeader(false);

    expect(screen.queryByRole('link', { name: 'shell.openPos' })).not.toBeInTheDocument();
  });
});
