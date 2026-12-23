import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SupportAccessService } from '../support-access.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { EmailService } from '../../../shared/mail/email.service';
import { AdminApprovalsService } from '../../admin/admin-approvals.service';

describe('SupportAccessService', () => {
  let service: SupportAccessService;

  const now = new Date('2026-12-22T12:00:00.000Z');

  const mockPrisma = {
    userOrganization: { findUnique: jest.fn(), findFirst: jest.fn() },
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
    supportAccessRequest: {
      findFirst: jest.fn(),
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
  const mockMail = {
    sendImpersonationRequest: jest.fn().mockResolvedValue(false),
  };
  const mockApprovals = { log: jest.fn().mockResolvedValue({}) };

  const customer = {
    id: 'customer-1',
    role: 'employee',
    orgId: 'org-1',
  };

  const admin = { id: 'admin-1', role: 'admin' };
  const support = { id: 'support-1', role: 'support' };
  const master = { id: 'master-1', role: 'master' };

  const pendingRequest = {
    id: '11111111-1111-1111-1111-111111111111',
    requestedById: 'admin-1',
    targetUserId: 'customer-1',
    organizationId: 'org-1',
    reason: 'Revisar factura',
    durationMinutes: 60,
    status: 'pending',
    expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
    respondedAt: null,
    createdAt: now,
    updatedAt: now,
    requestedBy: {
      id: 'admin-1',
      firstName: 'Luis',
      lastName: 'Admin',
      email: 'luis@cuadra.app',
    },
    targetUser: {
      id: 'customer-1',
      firstName: 'Ana',
      lastName: 'Pérez',
      email: 'cliente@cuadra.app',
    },
  };

  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(now);
    jest.clearAllMocks();
    mockPrisma.supportAccessRequest.updateMany.mockResolvedValue({ count: 0 });
    mockPrisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (tx: typeof mockPrisma) => unknown)(mockPrisma);
      }
      return Promise.all(arg as Promise<unknown>[]);
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupportAccessService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwt },
        { provide: EmailService, useValue: mockMail },
        { provide: AdminApprovalsService, useValue: mockApprovals },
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

  it('lets platform support start impersonation when a grant is active', async () => {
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
      id: 'session-support',
    });

    const result = await service.start(support, {
      targetUserId: 'customer-1',
      organizationId: 'org-1',
    });

    expect(result.data.sessionId).toBe('session-support');
    expect(mockPrisma.supportImpersonationSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        adminUserId: 'support-1',
        targetUserId: 'customer-1',
      }),
    });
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

  it('lets an admin create a pending support access request', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'customer-1',
      email: 'cliente@cuadra.app',
      isActive: true,
      deletedAt: null,
      kind: 'tenant',
      currentOrganizationId: 'org-1',
      role: { slug: 'employee' },
    });
    mockPrisma.userOrganization.findUnique.mockResolvedValue({
      userId: 'customer-1',
    });
    mockPrisma.supportAccessRequest.findFirst.mockResolvedValue(null);
    mockPrisma.supportAccessRequest.create.mockResolvedValue(pendingRequest);

    const result = await service.createRequest(admin, {
      targetUserId: 'customer-1',
      reason: 'Revisar factura',
      durationMinutes: 60,
      organizationId: 'org-1',
    });

    expect(result.data.status).toBe('pending');
    expect(mockPrisma.supportAccessRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          requestedById: 'admin-1',
          targetUserId: 'customer-1',
          durationMinutes: 60,
          status: 'pending',
        }),
      }),
    );
    expect(mockApprovals.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'REQUEST_SUPPORT_ACCESS',
        entityId: pendingRequest.id,
      }),
    );
    expect(mockMail.sendImpersonationRequest).toHaveBeenCalled();
  });

  it('still creates the request when mail delivery fails', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'customer-1',
      email: 'cliente@cuadra.app',
      isActive: true,
      deletedAt: null,
      kind: 'tenant',
      currentOrganizationId: 'org-1',
    });
    mockPrisma.userOrganization.findUnique.mockResolvedValue({
      userId: 'customer-1',
    });
    mockPrisma.supportAccessRequest.findFirst.mockResolvedValue(null);
    mockPrisma.supportAccessRequest.create.mockResolvedValue(pendingRequest);
    mockMail.sendImpersonationRequest.mockRejectedValue(new Error('smtp down'));

    const result = await service.createRequest(admin, {
      targetUserId: 'customer-1',
      reason: 'Revisar factura',
      durationMinutes: 60,
      organizationId: 'org-1',
    });

    expect(result.data.id).toBe(pendingRequest.id);
  });

  it('blocks creating or cancelling a request during impersonation', async () => {
    const impersonatingAdmin = {
      ...admin,
      impersonationSessionId: 'session-1',
    };

    await expect(
      service.createRequest(impersonatingAdmin, {
        targetUserId: 'customer-1',
        reason: 'Revisar factura',
        durationMinutes: 60,
      }),
    ).rejects.toMatchObject({
      message: 'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
    });

    await expect(
      service.cancelRequest(impersonatingAdmin, pendingRequest.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a duplicate pending request for the same target user', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'customer-1',
      email: 'cliente@cuadra.app',
      isActive: true,
      deletedAt: null,
      kind: 'tenant',
      currentOrganizationId: 'org-1',
    });
    mockPrisma.userOrganization.findUnique.mockResolvedValue({
      userId: 'customer-1',
    });
    mockPrisma.supportAccessRequest.findFirst.mockResolvedValue(pendingRequest);

    await expect(
      service.createRequest(admin, {
        targetUserId: 'customer-1',
        reason: 'Revisar factura',
        durationMinutes: 60,
        organizationId: 'org-1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('cancels a pending request', async () => {
    mockPrisma.supportAccessRequest.findUnique.mockResolvedValue(
      pendingRequest,
    );
    mockPrisma.supportAccessRequest.update.mockResolvedValue({
      ...pendingRequest,
      status: 'cancelled',
      respondedAt: now,
    });

    const result = await service.cancelRequest(admin, pendingRequest.id);

    expect(result.data.status).toBe('cancelled');
    expect(mockApprovals.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CANCEL_SUPPORT_ACCESS_REQUEST',
        entityId: pendingRequest.id,
      }),
    );
  });

  it('approves a request and activates a support access grant', async () => {
    mockPrisma.supportAccessRequest.findUnique.mockResolvedValue(
      pendingRequest,
    );
    mockPrisma.supportAccessRequest.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.userOrganization.findUnique.mockResolvedValue({
      userId: 'customer-1',
    });
    mockPrisma.supportAccessGrant.findMany.mockResolvedValue([]);
    mockPrisma.supportAccessGrant.create.mockResolvedValue({
      id: 'grant-1',
      expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
    });

    const result = await service.approveRequest(customer, pendingRequest.id);

    expect(result.data.active).toBe(true);
    expect(result.data.grantId).toBe('grant-1');
    expect(mockPrisma.supportAccessGrant.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'customer-1',
        organizationId: 'org-1',
        grantedByUserId: 'customer-1',
      }),
    });
  });

  it('rejects a pending request owned by the current user', async () => {
    mockPrisma.supportAccessRequest.findUnique.mockResolvedValue(
      pendingRequest,
    );
    mockPrisma.supportAccessRequest.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.rejectRequest(customer, pendingRequest.id);

    expect(result.data.status).toBe('rejected');
    expect(mockPrisma.supportAccessGrant.create).not.toHaveBeenCalled();
  });

  it('rejects expired or non-owned requests', async () => {
    mockPrisma.supportAccessRequest.findUnique.mockResolvedValue({
      ...pendingRequest,
      expiresAt: new Date(now.getTime() - 1000),
    });
    mockPrisma.supportAccessRequest.update.mockResolvedValue({
      ...pendingRequest,
      status: 'expired',
    });

    await expect(
      service.approveRequest(customer, pendingRequest.id),
    ).rejects.toBeInstanceOf(BadRequestException);

    mockPrisma.supportAccessRequest.findUnique.mockResolvedValue({
      ...pendingRequest,
      targetUserId: 'someone-else',
    });

    await expect(
      service.rejectRequest(customer, pendingRequest.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('prevents an impersonating admin from approving a request', async () => {
    await expect(
      service.approveRequest(
        { ...customer, impersonationSessionId: 'session-1' },
        pendingRequest.id,
      ),
    ).rejects.toMatchObject({
      message: 'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
    });
    expect(mockPrisma.supportAccessRequest.findUnique).not.toHaveBeenCalled();
  });
});
