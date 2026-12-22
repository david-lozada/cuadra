import { UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '../auth.guard';

describe('AuthGuard impersonation', () => {
  const jwtService = { verifyAsync: jest.fn() };
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
  const prisma = {
    user: { findUnique: jest.fn() },
    userOrganization: { findUnique: jest.fn() },
    supportImpersonationSession: { findUnique: jest.fn() },
  };

  const guard = new AuthGuard(
    jwtService as never,
    reflector as never,
    prisma as never,
  );

  const context = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        headers: { authorization: 'Bearer token' },
      }),
    }),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    reflector.getAllAndOverride.mockReturnValue(false);
    jwtService.verifyAsync.mockResolvedValue({
      type: 'access',
      sub: 'customer-1',
      email: 'c@cuadra.app',
      orgId: 'org-1',
      impersonationSessionId: 'session-1',
      impersonatedBy: 'admin-1',
    });
    prisma.user.findUnique.mockResolvedValue({
      isActive: true,
      email: 'c@cuadra.app',
      role: { slug: 'employee' },
    });
    prisma.userOrganization.findUnique.mockResolvedValue({
      role: { slug: 'executive' },
    });
  });

  it('allows a live impersonation session', async () => {
    prisma.supportImpersonationSession.findUnique.mockResolvedValue({
      id: 'session-1',
      targetUserId: 'customer-1',
      endedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      grant: { revokedAt: null, expiresAt: new Date(Date.now() + 60_000) },
    });

    await expect(guard.canActivate(context as never)).resolves.toBe(true);
  });

  it('rejects a revoked grant immediately', async () => {
    prisma.supportImpersonationSession.findUnique.mockResolvedValue({
      id: 'session-1',
      targetUserId: 'customer-1',
      endedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      grant: {
        revokedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
