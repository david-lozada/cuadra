import { ForbiddenException } from '@nestjs/common';
import { TenantMiddleware } from '../tenant.middleware';
import { ContextService } from '../context.service';

describe('TenantMiddleware cross-org isolation', () => {
  const orgA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const orgB = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const orgC = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const userId = 'user-1';

  const prisma = {
    userOrganization: { findUnique: jest.fn() },
    organization: { findUnique: jest.fn() },
    company: { findMany: jest.fn() },
    userCompany: { findMany: jest.fn() },
  };
  const jwt = { verify: jest.fn() };
  const cache = {
    get: jest.fn().mockResolvedValue({
      organizationId: orgB,
      organizationSlug: 'org-b',
      planName: 'free',
      features: [],
    }),
    set: jest.fn(),
  };

  let context: ContextService;
  let middleware: TenantMiddleware;

  beforeEach(() => {
    jest.clearAllMocks();
    context = new ContextService();
    middleware = new TenantMiddleware(
      context,
      prisma as never,
      jwt as never,
      cache as never,
    );
    jwt.verify.mockReturnValue({
      sub: userId,
      kind: 'tenant',
      orgId: orgA,
      orgRole: 'executive',
      role: 'employee',
    });
    prisma.company.findMany.mockResolvedValue([]);
    prisma.userCompany.findMany.mockResolvedValue([]);
    cache.get.mockImplementation(async (orgId: string) => ({
      organizationId: orgId,
      organizationSlug: orgId,
      planName: 'free',
      features: [],
    }));
  });

  async function run(req: {
    headers: Record<string, string>;
    cookies?: Record<string, string>;
  }) {
    let captured = context.getCurrent();
    await middleware.use(req as never, {} as never, () => {
      captured = context.getCurrent();
    });
    return captured;
  }

  it('uses employee role in org B when the JWT is executive in org A (header)', async () => {
    prisma.userOrganization.findUnique.mockResolvedValue({
      isActive: true,
      role: { slug: 'employee' },
      user: { isActive: true, archivedAt: null },
      organization: { isActive: true, archivedAt: null },
    });

    const ctx = await run({
      headers: {
        authorization: 'Bearer token',
        'x-organization-id': orgB,
      },
    });

    expect(prisma.userOrganization.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId_organizationId: { userId, organizationId: orgB },
        },
      }),
    );
    expect(ctx?.organizationId).toBe(orgB);
    expect(ctx?.orgRole).toBe('employee');
  });

  it('uses employee role in org B when switching via cookie', async () => {
    prisma.userOrganization.findUnique.mockResolvedValue({
      isActive: true,
      role: { slug: 'employee' },
      user: { isActive: true, archivedAt: null },
      organization: { isActive: true, archivedAt: null },
    });

    const ctx = await run({
      headers: { authorization: 'Bearer token' },
      cookies: { organization_id: orgB },
    });

    expect(ctx?.organizationId).toBe(orgB);
    expect(ctx?.orgRole).toBe('employee');
  });

  it('rejects a header switch to an org the user does not belong to', async () => {
    prisma.userOrganization.findUnique.mockResolvedValue(null);

    await expect(
      run({
        headers: {
          authorization: 'Bearer token',
          'x-organization-id': orgC,
        },
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a cookie switch to an org the user does not belong to', async () => {
    prisma.userOrganization.findUnique.mockResolvedValue(null);

    await expect(
      run({
        headers: { authorization: 'Bearer token' },
        cookies: { organization_id: orgC },
      }),
    ).rejects.toMatchObject({ message: 'AUTH.NOT_ORG_MEMBER' });
  });

  it('rejects access to an archived organization', async () => {
    prisma.userOrganization.findUnique.mockResolvedValue({
      role: { slug: 'employee' },
      user: { isActive: true, archivedAt: null },
      organization: { isActive: false, archivedAt: new Date() },
    });

    await expect(
      run({
        headers: {
          authorization: 'Bearer token',
          'x-organization-id': orgB,
        },
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
