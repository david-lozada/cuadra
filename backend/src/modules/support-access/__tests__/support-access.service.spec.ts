import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SupportAccessService } from '../support-access.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';

describe('SupportAccessService', () => {
  let service: SupportAccessService;

  const now = new Date('2026-12-22T12:00:00.000Z');

  const mockPrisma = {
    userOrganization: { findUnique: jest.fn() },
    supportAccessGrant: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    supportImpersonationSession: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    user: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  };

  const mockJwt = { sign: jest.fn().mockReturnValue('impersonation.jwt') };

  const customer = {
    id: 'customer-1',
    role: 'employee',
    orgId: 'org-1',
  };

  const admin = { id: 'admin-1', role: 'admin' };
  const master = { id: 'master-1', role: 'master' };

  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(now);
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupportAccessService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwt },
      ],
    }).compile();

    service = module.get(SupportAccessService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('requires consent before impersonation (403 without grant)', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'customer-1',
      isActive: true,
      deletedAt: null,
      role: { slug: 'employee' },
    });
    mockPrisma.supportAccessGrant.findFirst.mockResolvedValue(null);

    await expect(
      service.start(admin, {
        targetUserId: 'customer-1',
        organizationId: 'org-1',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    try {
      await service.start(admin, {
        targetUserId: 'customer-1',
        organizationId: 'org-1',
      });
    } catch (err) {
      expect((err as ForbiddenException).message).toBe(
        'SUPPORT_ACCESS.CONSENT_REQUIRED',
      );
    }
  });

  it('rejects an expired grant', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'customer-1',
      isActive: true,
      deletedAt: null,
      role: { slug: 'employee' },
    });
    mockPrisma.supportAccessGrant.findFirst.mockResolvedValue(null);

    await expect(
      service.start(master, {
        targetUserId: 'customer-1',
        organizationId: 'org-1',
      }),
    ).rejects.toMatchObject({ message: 'SUPPORT_ACCESS.CONSENT_REQUIRED' });
  });

  it('creates an audit session and impersonation token when consent is active', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'customer-1',
      email: 'cliente@cuadra.app',
      firstName: 'Ana',
      lastName: 'Pérez',
      userName: 'ana',
      isActive: true,
      deletedAt: null,
      mustChangePassword: false,
      role: { id: 'role-emp', name: 'Empleado', slug: 'employee' },
    });
    mockPrisma.supportAccessGrant.findFirst.mockResolvedValue({
      id: 'grant-1',
      organizationId: 'org-1',
      expiresAt: new Date(now.getTime() + 4 * 60 * 60 * 1000),
      revokedAt: null,
    });
    mockPrisma.userOrganization.findUnique.mockResolvedValue({
      role: { slug: 'executive' },
      organization: {
        id: 'org-1',
        name: 'Bodega Ana',
        slug: 'bodega-ana',
        plan: null,
        subscriptionStatus: 'active',
        subscriptionExpiresAt: null,
      },
    });
    mockPrisma.supportImpersonationSession.create.mockResolvedValue({
      id: 'session-1',
    });

    const result = await service.start(admin, {
      targetUserId: 'customer-1',
      organizationId: 'org-1',
      reason: 'Revisar factura',
    });

    expect(mockPrisma.supportImpersonationSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        grantId: 'grant-1',
        adminUserId: 'admin-1',
        targetUserId: 'customer-1',
        organizationId: 'org-1',
        reason: 'Revisar factura',
      }),
    });
    expect(mockJwt.sign).toHaveBeenCalledWith(
      expect.objectContaining({
        sub: 'customer-1',
        impersonatedBy: 'admin-1',
        impersonationSessionId: 'session-1',
      }),
      expect.objectContaining({ expiresIn: 3600 }),
    );
    expect(result.data.accessToken).toBe('impersonation.jwt');
    expect(result.data.sessionId).toBe('session-1');
  });

  it('caps impersonation TTL at the remaining grant lifetime', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'customer-1',
      email: 'cliente@cuadra.app',
      firstName: 'Ana',
      lastName: 'Pérez',
      userName: 'ana',
      isActive: true,
      deletedAt: null,
      mustChangePassword: false,
      role: { id: 'role-emp', name: 'Empleado', slug: 'employee' },
    });
    mockPrisma.supportAccessGrant.findFirst.mockResolvedValue({
      id: 'grant-1',
      organizationId: 'org-1',
      expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
      revokedAt: null,
    });
    mockPrisma.userOrganization.findUnique.mockResolvedValue({
      role: { slug: 'executive' },
      organization: {
        id: 'org-1',
        name: 'Bodega Ana',
        slug: 'bodega-ana',
        plan: null,
        subscriptionStatus: 'active',
        subscriptionExpiresAt: null,
      },
    });
    mockPrisma.supportImpersonationSession.create.mockResolvedValue({
      id: 'session-1',
    });

    await service.start(admin, {
      targetUserId: 'customer-1',
      organizationId: 'org-1',
    });

    expect(mockJwt.sign).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ expiresIn: 600 }),
    );
  });

  it('blocks impersonating self, master, and peer admins', async () => {
    await expect(
      service.start(admin, { targetUserId: 'admin-1' }),
    ).rejects.toMatchObject({
      message: 'SUPPORT_ACCESS.CANNOT_IMPERSONATE_SELF',
    });

    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'master-2',
      isActive: true,
      deletedAt: null,
      role: { slug: 'master' },
    });
    await expect(
      service.start(master, { targetUserId: 'master-2' }),
    ).rejects.toMatchObject({ message: 'SUPPORT_ACCESS.HIERARCHY' });

    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'admin-2',
      isActive: true,
      deletedAt: null,
      role: { slug: 'admin' },
    });
    await expect(
      service.start(admin, { targetUserId: 'admin-2' }),
    ).rejects.toMatchObject({ message: 'SUPPORT_ACCESS.HIERARCHY' });
  });

  it('revokes active grants and ends impersonation sessions immediately', async () => {
    mockPrisma.supportAccessGrant.findMany.mockResolvedValue([
      { id: 'grant-1' },
    ]);
    mockPrisma.$transaction.mockResolvedValue([]);

    await service.revoke(customer);

    expect(mockPrisma.$transaction).toHaveBeenCalled();
    expect(mockPrisma.supportAccessGrant.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['grant-1'] } },
      data: { revokedAt: now },
    });
    expect(
      mockPrisma.supportImpersonationSession.updateMany,
    ).toHaveBeenCalledWith({
      where: { grantId: { in: ['grant-1'] }, endedAt: null },
      data: { endedAt: now },
    });
  });

  it('rejects a revoked or ended impersonation session', async () => {
    mockPrisma.supportImpersonationSession.findUnique.mockResolvedValue({
      id: 'session-1',
      endedAt: now,
      expiresAt: new Date(now.getTime() + 1000),
      grant: { revokedAt: null, expiresAt: new Date(now.getTime() + 1000) },
    });

    await expect(
      service.assertSessionActive('session-1'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    mockPrisma.supportImpersonationSession.findUnique.mockResolvedValue({
      id: 'session-1',
      endedAt: null,
      expiresAt: new Date(now.getTime() + 1000),
      grant: { revokedAt: now, expiresAt: new Date(now.getTime() + 1000) },
    });

    await expect(
      service.assertSessionActive('session-1'),
    ).rejects.toMatchObject({
      message: 'SUPPORT_ACCESS.SESSION_INVALID',
    });
  });

  it('creates a grant for the current customer organization', async () => {
    mockPrisma.userOrganization.findUnique.mockResolvedValue({
      userId: 'customer-1',
    });
    mockPrisma.supportAccessGrant.findMany.mockResolvedValue([]);
    mockPrisma.supportAccessGrant.create.mockResolvedValue({
      id: 'grant-1',
      expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
    });

    const result = await service.grant(customer, { duration: '1h' });
    expect(result.data.active).toBe(true);
    expect(mockPrisma.supportAccessGrant.create).toHaveBeenCalled();
  });
});
