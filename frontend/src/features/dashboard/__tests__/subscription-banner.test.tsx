import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { SubscriptionBanner } from '../components/subscription-banner';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
    locale: 'es',
  }),
}));

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from '@/providers/auth-provider';

const mockUseAuth = vi.mocked(useAuth);

const trialingOrg = {
  subscriptionStatus: 'trialing' as const,
  subscriptionExpiresAt: '2026-12-31',
  plan: { label: 'Básico' },
};

describe('SubscriptionBanner', () => {
  it('links executives to billing', () => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'executive',
      currentOrg: trialingOrg,
    } as ReturnType<typeof useAuth>);

    render(<SubscriptionBanner />);

    expect(screen.getByRole('link')).toHaveAttribute('href', '/billing');
    expect(screen.queryByText('subscription.banner.contactExecutive')).not.toBeInTheDocument();
  });

  it('asks managers to contact an executive instead of linking to billing', () => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'manager',
      currentOrg: trialingOrg,
    } as ReturnType<typeof useAuth>);

    render(<SubscriptionBanner />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('subscription.banner.contactExecutive')).toBeInTheDocument();
  });
});
