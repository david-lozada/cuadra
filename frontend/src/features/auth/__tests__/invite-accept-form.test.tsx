import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import InviteAcceptForm from '@/features/auth/components/invite-accept-form';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string, params?: Record<string, string>) =>
      params ? `${k}:${Object.values(params).join(',')}` : k,
  }),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('code=invite-1'),
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const authState = {
  isAuthenticated: false,
  user: null as { email: string } | null,
  registerWithInvite: vi.fn(),
  acceptInvite: vi.fn(),
  logout: vi.fn(),
};

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => authState,
}));

vi.mock('@/features/auth/services/auth.service', () => ({
  authService: {
    getInvite: vi.fn(),
  },
}));

import { authService } from '@/features/auth/services/auth.service';

const preview = {
  email: 'ana@example.com',
  organization: { id: 'o1', name: 'Acme', slug: 'acme' },
  role: { id: 'r1', name: 'Gerente', slug: 'manager' },
  expiresAt: '2026-12-30T00:00:00.000Z',
  accountExists: false,
};

describe('InviteAcceptForm', () => {
  beforeEach(() => {
    authState.isAuthenticated = false;
    authState.user = null;
    vi.mocked(authService.getInvite).mockResolvedValue(preview);
  });

  it('shows the registration form when the account does not exist', async () => {
    render(<InviteAcceptForm />);
    await waitFor(() => {
      expect(screen.getByText('auth.invite.submit')).toBeInTheDocument();
    });
  });

  it('asks an existing logged-out user to sign in', async () => {
    vi.mocked(authService.getInvite).mockResolvedValue({
      ...preview,
      accountExists: true,
    });
    render(<InviteAcceptForm />);
    await waitFor(() => {
      expect(screen.getByText('auth.invite.signIn')).toBeInTheDocument();
    });
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      expect.stringContaining('/login?redirect='),
    );
  });

  it('shows accept confirmation when the matching user is logged in', async () => {
    authState.isAuthenticated = true;
    authState.user = { email: 'ana@example.com' };
    vi.mocked(authService.getInvite).mockResolvedValue({
      ...preview,
      accountExists: true,
    });
    render(<InviteAcceptForm />);
    await waitFor(() => {
      expect(screen.getByText('auth.invite.accept')).toBeInTheDocument();
    });
  });

  it('asks to switch account when logged in with a different email', async () => {
    authState.isAuthenticated = true;
    authState.user = { email: 'other@example.com' };
    render(<InviteAcceptForm />);
    await waitFor(() => {
      expect(screen.getByText('auth.invite.switchAccount')).toBeInTheDocument();
    });
  });
});
