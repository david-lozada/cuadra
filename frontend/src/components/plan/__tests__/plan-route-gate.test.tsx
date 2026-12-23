import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { PlanRouteGate } from '../plan-route-gate';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
    locale: 'es',
  }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

import { useAuth } from '@/providers/auth-provider';

const mockUseAuth = vi.mocked(useAuth);

describe('PlanRouteGate', () => {
  it('renders an upgrade card when a Básico org opens a Negocio route', () => {
    mockUseAuth.mockReturnValue({
      currentOrg: { plan: { name: 'basico' } },
      systemRoleSlug: 'employee',
      effectiveRoleSlug: 'executive',
    } as ReturnType<typeof useAuth>);

    render(
      <PlanRouteGate pathname="/batches">
        <div>batches-page</div>
      </PlanRouteGate>,
    );

    expect(screen.queryByText('batches-page')).not.toBeInTheDocument();
    expect(screen.getByText('plan.upgradeScreen.title')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'plan.upgradeScreen.cta' })).toHaveAttribute(
      'href',
      '/billing',
    );
  });

  it('asks a manager to contact an executive instead of linking to billing', () => {
    mockUseAuth.mockReturnValue({
      currentOrg: { plan: { name: 'basico' } },
      systemRoleSlug: 'employee',
      effectiveRoleSlug: 'manager',
    } as ReturnType<typeof useAuth>);

    render(
      <PlanRouteGate pathname="/batches">
        <div>batches-page</div>
      </PlanRouteGate>,
    );

    expect(screen.queryByRole('link', { name: 'plan.upgradeScreen.cta' })).not.toBeInTheDocument();
    expect(screen.getByText('plan.upgradeScreen.contactExecutive')).toBeInTheDocument();
  });

  it('lets master open gated routes', () => {
    mockUseAuth.mockReturnValue({
      currentOrg: { plan: { name: 'basico' } },
      systemRoleSlug: 'master',
    } as ReturnType<typeof useAuth>);

    render(
      <PlanRouteGate pathname="/assistant">
        <div>assistant-page</div>
      </PlanRouteGate>,
    );

    expect(screen.getByText('assistant-page')).toBeInTheDocument();
  });
});
