import { ForbiddenException } from '@nestjs/common';
import { AuthGuard } from '../auth.guard';

describe('AuthGuard org switch', () => {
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

  function contextFor(req: {
    headers: Record<string, string>;
    cookies?: Record<string, string>;
    user?: Record<string, unknown>;
  }) {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    reflector.getAllAndOverride.mockReturnValue(false);
    jwtService.verifyAsync.mockResolvedValue({
      type: 'access',
      sub: 'user-1',
      email: 'exec@example.com',
      kind: 'tenant',
      orgId: 'org-a',
      orgRole: 'executive',
      role: 'employee',
    });
    prisma.user.findUnique.mockResolvedValue({
      isActive: true,
      email: 'exec@example.com',
      role: { slug: 'employee' },
      kind: 'tenant',
    });
  });

  it('sets employee orgRole when switching by header into org B', async () => {
    prisma.userOrganization.findUnique.mockResolvedValue({
      role: { slug: 'employee' },
    });
    const req = {
      headers: {
        authorization: 'Bearer token',
        'x-organization-id': 'org-b',
      },
    };

    await expect(guard.canActivate(contextFor(req) as never)).resolves.toBe(
      true,
    );
    expect(req).toMatchObject({
      user: { orgId: 'org-b', orgRole: 'employee' },
    });
  });

  it('rejects a cookie switch to an org without membership', async () => {
    prisma.userOrganization.findUnique.mockResolvedValue(null);
    const req = {
      headers: { authorization: 'Bearer token' },
      cookies: { organization_id: 'org-c' },
    };

    await expect(
      guard.canActivate(contextFor(req) as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
