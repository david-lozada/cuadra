import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { OrgInvitesService } from '../org-invites.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { MailService } from '../../../shared/mail/mail.service';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { setRoleLevels } from '../../../common/auth/role-hierarchy';

describe('OrgInvitesService', () => {
  let service: OrgInvitesService;
  const orgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  let orgRole = 'executive';

  const mockPrisma = {
    role: { findUnique: jest.fn() },
    organization: { findUnique: jest.fn() },
    userOrganization: { findFirst: jest.fn(), count: jest.fn() },
    company: { findMany: jest.fn() },
    userCompany: { findMany: jest.fn() },
    invite: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn(),
    $executeRaw: jest.fn(),
  };
  const mockMail = { sendInviteEmail: jest.fn().mockResolvedValue(false) };
  const mockContext = {
    getCurrent: () => ({
      organizationId: orgId,
      orgRole,
      userId: 'actor-1',
    }),
  };

  beforeEach(async () => {
    orgRole = 'executive';
    setRoleLevels({
      master: 100,
      admin: 90,
      support: 70,
      executive: 80,
      manager: 60,
      employee: 40,
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrgInvitesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ContextService, useValue: mockContext },
        { provide: MailService, useValue: mockMail },
        {
          provide: AuditLogService,
          useValue: { log: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();
    service = module.get(OrgInvitesService);
    jest.clearAllMocks();
    mockMail.sendInviteEmail.mockResolvedValue(false);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma),
    );
    mockPrisma.$executeRaw.mockResolvedValue(1);
    mockPrisma.company.findMany.mockResolvedValue([]);
    mockPrisma.userCompany.findMany.mockResolvedValue([]);
  });

  it('lets an executive invite another executive and returns a copyable URL', async () => {
    mockPrisma.role.findUnique.mockResolvedValue({
      id: 'role-exec',
      slug: 'executive',
      name: 'Ejecutivo',
      type: 'org',
    });
    mockPrisma.userOrganization.findFirst.mockResolvedValue(null);
    mockPrisma.invite.findFirst.mockResolvedValue(null);
    mockPrisma.organization.findUnique.mockResolvedValue({ plan: null });
    mockPrisma.invite.create.mockResolvedValue({
      id: 'inv-1',
      code: 'code-1',
      email: 'cofounder@example.com',
      expiresAt: new Date(Date.now() + 86400000),
      organization: { name: 'Acme' },
      role: { id: 'role-exec', name: 'Ejecutivo', slug: 'executive' },
    });

    const result = await service.create(
      { email: 'Cofounder@Example.com', roleId: 'role-exec' },
      'actor-1',
    );

    expect(result.data.inviteUrl).toContain('/invite/?code=');
    expect(result.data.email).toBe('cofounder@example.com');
    expect(mockPrisma.invite.create).toHaveBeenCalled();
  });

  it('blocks a manager from inviting a manager', async () => {
    orgRole = 'manager';
    mockPrisma.role.findUnique.mockResolvedValue({
      id: 'role-mgr',
      slug: 'manager',
      name: 'Gerente',
      type: 'org',
    });

    await expect(
      service.create(
        { email: 'peer@example.com', roleId: 'role-mgr' },
        'actor-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('lists invites only for the active organization', async () => {
    mockPrisma.invite.findMany.mockResolvedValue([]);
    mockPrisma.invite.count.mockResolvedValue(0);

    await service.findAll();

    expect(mockPrisma.invite.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: orgId, used: false },
      }),
    );
  });

  it('rejects inviting an email that is already an active member', async () => {
    mockPrisma.role.findUnique.mockResolvedValue({
      id: 'role-emp',
      slug: 'employee',
      name: 'Empleado',
      type: 'org',
    });
    mockPrisma.userOrganization.findFirst.mockResolvedValue({ userId: 'u1' });

    await expect(
      service.create(
        { email: 'member@example.com', roleId: 'role-emp' },
        'actor-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
