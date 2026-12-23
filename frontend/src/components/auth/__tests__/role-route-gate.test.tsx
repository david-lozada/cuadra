import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { RoleRouteGate } from '../role-route-gate';

const replace = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from '@/providers/auth-provider';

const mockUseAuth = vi.mocked(useAuth);

describe('RoleRouteGate', () => {
  beforeEach(() => {
    replace.mockReset();
  });

  it('redirects an employee away from manager-only admin routes', async () => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'employee',
    } as ReturnType<typeof useAuth>);

    render(
      <RoleRouteGate pathname="/accounts-payable">
        <div>accounts-payable-page</div>
      </RoleRouteGate>,
    );

    expect(screen.queryByText('accounts-payable-page')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith('/dashboard');
    });
  });

  it.each([
    '/categories',
    '/batches',
    '/cash-registers',
    '/settings/payments/transactions',
    '/assistant',
    '/exchange-rates',
    '/settings/sync/conflicts',
  ])(
    'redirects an employee away from %s',
    async (pathname) => {
      mockUseAuth.mockReturnValue({
        effectiveRoleSlug: 'employee',
      } as ReturnType<typeof useAuth>);

      render(
        <RoleRouteGate pathname={pathname}>
          <div>admin-page</div>
        </RoleRouteGate>,
      );

      expect(screen.queryByText('admin-page')).not.toBeInTheDocument();
      await waitFor(() => {
        expect(replace).toHaveBeenCalledWith('/dashboard');
      });
    },
  );

  it('lets an employee open POS and accounts receivable', () => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'employee',
    } as ReturnType<typeof useAuth>);

    const { rerender } = render(
      <RoleRouteGate pathname="/pos">
        <div>pos-page</div>
      </RoleRouteGate>,
    );
    expect(screen.getByText('pos-page')).toBeInTheDocument();

    rerender(
      <RoleRouteGate pathname="/accounts-receivable">
        <div>accounts-receivable-page</div>
      </RoleRouteGate>,
    );
    expect(screen.getByText('accounts-receivable-page')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('lets a manager open accounts payable', () => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'manager',
    } as ReturnType<typeof useAuth>);

    render(
      <RoleRouteGate pathname="/accounts-payable">
        <div>accounts-payable-page</div>
      </RoleRouteGate>,
    );

    expect(screen.getByText('accounts-payable-page')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
