import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '@/providers/auth-provider';
import { authService } from '@/features/auth/services/auth.service';
import type { OrganizationDetail, User } from '@/features/auth/models/auth.model';

const { syncStart, syncStop, syncOnOrgSwitch, syncForceSync } = vi.hoisted(() => ({
  syncStart: vi.fn(),
  syncStop: vi.fn(),
  syncOnOrgSwitch: vi.fn(),
  syncForceSync: vi.fn(),
}));

vi.mock('@/lib/sync/sync-engine', () => ({
  syncEngine: {
    start: syncStart,
    stop: syncStop,
    onOrgSwitch: syncOnOrgSwitch,
    forceSync: syncForceSync,
  },
}));

vi.mock('@/lib/sync/network-status', () => ({
  networkStatus: {
    isOnline: true,
    start: vi.fn(),
    stop: vi.fn(),
    setOnline: vi.fn(),
  },
}));

vi.mock('@/lib/sync/db', () => ({
  localDb: {
    syncMetadata: {
      get: vi.fn().mockResolvedValue(undefined),
    },
  },
}));

vi.mock('@/features/auth/services/auth.service', () => ({
  authService: {
    login: vi.fn(),
    registerWithInvite: vi.fn(),
    acceptInvite: vi.fn(),
    logout: vi.fn(),
    selectOrg: vi.fn(),
    getMe: vi.fn(),
    refresh: vi.fn(),
  },
}));

vi.mock('@/features/auth/components/pin-setup', () => ({
  PinSetup: () => null,
}));

vi.mock('@/features/auth/components/pin-unlock', () => ({
  PinUnlock: () => null,
}));

const user: User = {
  id: 'user-1',
  firstName: 'Ana',
  lastName: 'Perez',
  userName: 'ana',
  email: 'ana@example.com',
  idRole: 'role-1',
  isActive: true,
  mustChangePassword: false,
  role: { id: 'role-1', name: 'Admin', slug: 'admin' },
};

const organizations = [
  { id: 'org-1', name: 'Bodega Centro', slug: 'centro', plan: null, role: 'manager' },
  { id: 'org-2', name: 'Bodega Este', slug: 'este', plan: null, role: 'employee' },
];

const selectedOrg: OrganizationDetail = {
  id: 'org-1',
  name: 'Bodega Centro',
  slug: 'centro',
  plan: null,
  subscriptionStatus: 'active',
  subscriptionExpiresAt: null,
  role: 'manager',
};

function unsignedToken(payload: Record<string, unknown>): string {
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `eyJhbGciOiJub25lIn0.${body}.sig`;
}

const tokenWithoutOrg = unsignedToken({ sub: 'user-1', role: 'admin' });
const tokenWithOrg = unsignedToken({
  sub: 'user-1',
  role: 'admin',
  orgId: 'org-1',
  orgRole: 'manager',
});

function Probe() {
  const auth = useAuth();
  return (
    <>
      <button type="button" onClick={() => void auth.login(user.email, 'secret')}>
        login
      </button>
      <button type="button" onClick={() => void auth.selectOrg('org-1')}>
        select
      </button>
      <span data-testid="org-count">{auth.organizations.length}</span>
      <span data-testid="current-org">{auth.currentOrg?.id ?? ''}</span>
    </>
  );
}

describe('AuthProvider sync org gate', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('does not start sync on the org picker when login has no orgId', async () => {
    localStorage.setItem('currentOrgId', 'stale-org');
    vi.mocked(authService.login).mockResolvedValue({
      user,
      accessToken: tokenWithoutOrg,
      refreshToken: 'refresh',
      expiresIn: 900,
      organizations,
    });

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'login' }));

    await waitFor(() => {
      expect(screen.getByTestId('org-count')).toHaveTextContent('2');
    });

    expect(syncStart).not.toHaveBeenCalled();
    expect(syncOnOrgSwitch).not.toHaveBeenCalled();
    expect(localStorage.getItem('currentOrgId')).toBeNull();
    expect(screen.getByTestId('current-org')).toHaveTextContent('');
  });

  it('starts sync after select-org attaches orgId', async () => {
    vi.mocked(authService.login).mockResolvedValue({
      user,
      accessToken: tokenWithoutOrg,
      refreshToken: 'refresh',
      expiresIn: 900,
      organizations,
    });
    vi.mocked(authService.selectOrg).mockResolvedValue({
      user,
      accessToken: tokenWithOrg,
      refreshToken: 'refresh-2',
      expiresIn: 900,
      organization: selectedOrg,
    });

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'login' }));
    await waitFor(() => {
      expect(screen.getByTestId('org-count')).toHaveTextContent('2');
    });
    expect(syncStart).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'select' }));

    await waitFor(() => {
      expect(screen.getByTestId('current-org')).toHaveTextContent('org-1');
    });

    expect(syncStart).toHaveBeenCalledTimes(1);
    expect(syncOnOrgSwitch).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('accessToken')).toBe(tokenWithOrg);
    expect(localStorage.getItem('currentOrgId')).toBe('org-1');
  });

  it('starts sync immediately for a single-org login', async () => {
    vi.mocked(authService.login).mockResolvedValue({
      user,
      accessToken: tokenWithOrg,
      refreshToken: 'refresh',
      expiresIn: 900,
      organizations: [organizations[0]],
      organization: selectedOrg,
    });

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'login' }));

    await waitFor(() => {
      expect(screen.getByTestId('current-org')).toHaveTextContent('org-1');
    });

    expect(syncStart).toHaveBeenCalledTimes(1);
    expect(syncOnOrgSwitch).not.toHaveBeenCalled();
  });

  it('does not start sync on reload when a stored org id has no orgId in the token', async () => {
    localStorage.setItem('accessToken', tokenWithoutOrg);
    localStorage.setItem('refreshToken', 'refresh');
    localStorage.setItem('currentOrgId', 'org-1');
    localStorage.setItem('currentOrg', JSON.stringify(selectedOrg));
    vi.mocked(authService.getMe).mockResolvedValue(user);

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(authService.getMe).toHaveBeenCalled();
    });

    expect(syncStart).not.toHaveBeenCalled();
  });

  it('starts sync on reload when the stored token already has orgId', async () => {
    localStorage.setItem('accessToken', tokenWithOrg);
    localStorage.setItem('refreshToken', 'refresh');
    localStorage.setItem('currentOrgId', 'org-1');
    localStorage.setItem('currentOrg', JSON.stringify(selectedOrg));
    vi.mocked(authService.getMe).mockResolvedValue(user);

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(syncStart).toHaveBeenCalledTimes(1);
    });
  });
});
