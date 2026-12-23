import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nProvider } from '@/i18n';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { RegisterSession } from '@/features/cash-register/models/cash-register.model';

const sessionQuery = {
  data: null as RegisterSession | Record<string, never> | null,
};

vi.mock('@/features/cash-register/hooks/use-cash-register', () => ({
  useMyActiveSession: () => sessionQuery,
}));

import ActiveSessionBadge from '../active-session-badge';

const openSession: RegisterSession = {
  id: 'session-1',
  cashRegisterId: 'reg-1',
  userId: 'user-1',
  organizationId: 'org-1',
  initialCash: 50,
  initialCashUsd: 0,
  status: 'open',
  openedAt: '2026-01-01T00:00:00.000Z',
  closedAt: null,
  notes: null,
  cashRegister: { id: 'reg-1', name: 'Caja principal', code: 'C1' },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function renderBadge() {
  return render(
    <I18nProvider>
      <TooltipProvider>
        <ActiveSessionBadge />
      </TooltipProvider>
    </I18nProvider>,
  );
}

describe('ActiveSessionBadge', () => {
  beforeEach(() => {
    sessionQuery.data = null;
  });

  it.each([null, {}] as const)('renders nothing when the session is %s', (session) => {
    sessionQuery.data = session;
    const { container } = renderBadge();
    expect(container).toBeEmptyDOMElement();
  });

  it('renders the register name for a valid session', () => {
    sessionQuery.data = openSession;
    renderBadge();
    expect(screen.getByText('Caja principal')).toBeInTheDocument();
  });
});
