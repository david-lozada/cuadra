import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { AdminService } from '../admin.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { EmailService } from '../../../shared/mail/email.service';
import { OrgPlanCache } from '../../../shared/cache/org-plan-cache.service';
import { PasswordResetService } from '../../auth/password-reset.service';
import { setRoleLevels } from '../../../common/auth/role-hierarchy';

describe('AdminService archive lifecycle', () => {
  let service: AdminService;

  const mockPrisma = {
    user: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      updateMany: jest.fn(),
    },
    organization: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    role: { findUnique: jest.fn(), findFirst: jest.fn() },
    refreshToken: { deleteMany: jest.fn() },
    sale: { count: jest.fn() },
    salesDet: { count: jest.fn() },
    salePayment: { count: jest.fn() },
    purchaseOrder: { count: jest.fn() },
    purchaseOrderDet: { count: jest.fn() },
    accountsPayable: { count: jest.fn() },
    accountsReceivable: { count: jest.fn() },
    registerSession: { count: jest.fn() },
    registerSettlement: { count: jest.fn() },
    pagoMovilTransaction: { count: jest.fn() },
    subscriptionPayment: { count: jest.fn() },
    withholdingRecord: { count: jest.fn() },
    $transaction: jest.fn(),
  };

  const mockOrgPlanCache = {
    invalidate: jest.fn(),
    invalidateMany: jest.fn(),
    get: jest.fn(),
    set: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ContextService, useValue: { getCurrent: () => ({}) } },
        { provide: EmailService, useValue: { sendInvite: jest.fn() } },
        { provide: OrgPlanCache, useValue: mockOrgPlanCache },
        {
          provide: PasswordResetService,
          useValue: { issueForUser: jest.fn() },
        },
      ],
    }).compile();

    service = module.get(AdminService);
    jest.clearAllMocks();
    setRoleLevels({
      master: 100,
      admin: 90,
      executive: 80,
      manager: 60,
      employee: 40,
    });
  });

  const tenantUser = {
    id: 'user-1',
    email: 'ana@x.com',
    userName: 'anap',
    password: 'hashed',
    firstName: 'Ana',
    lastName: 'Perez',
    idRole: 'role-employee',
    kind: 'tenant',
    isActive: true,
    archivedAt: null,
    role: { slug: 'employee' },
    organizations: [],
  };

  const org = {
    id: 'org-1',
    name: 'Acme',
    slug: 'acme',
    isActive: true,
    archivedAt: null,
    userMemberships: [],
    plan: null,
  };

  function stubNoOrgHistory() {
    mockPrisma.sale.count.mockResolvedValue(0);
    mockPrisma.salesDet.count.mockResolvedValue(0);
    mockPrisma.salePayment.count.mockResolvedValue(0);
    mockPrisma.purchaseOrder.count.mockResolvedValue(0);
    mockPrisma.purchaseOrderDet.count.mockResolvedValue(0);
    mockPrisma.accountsPayable.count.mockResolvedValue(0);
    mockPrisma.accountsReceivable.count.mockResolvedValue(0);
    mockPrisma.registerSession.count.mockResolvedValue(0);
    mockPrisma.registerSettlement.count.mockResolvedValue(0);
    mockPrisma.pagoMovilTransaction.count.mockResolvedValue(0);
    mockPrisma.subscriptionPayment.count.mockResolvedValue(0);
    mockPrisma.withholdingRecord.count.mockResolvedValue(0);
  }

  describe('users', () => {
    test('archives a user, deactivates them, and revokes refresh tokens', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(tenantUser);
      mockPrisma.user.update.mockResolvedValue({
        ...tenantUser,
        isActive: false,
        archivedAt: new Date(),
        archivedById: 'admin-1',
      });
      mockPrisma.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.archiveUser('user-1', 'admin-1', 'admin');

      expect(result.message).toBe('ADMIN.USER_ARCHIVED');
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-1' },
          data: expect.objectContaining({
            archivedById: 'admin-1',
            isActive: false,
          }),
        }),
      );
      expect(mockPrisma.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
      });
    });

    test('blocks an admin from archiving themselves', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...tenantUser,
        id: 'admin-1',
      });

      await expect(
        service.archiveUser('admin-1', 'admin-1', 'admin'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    test('restores an archived user and reactivates them', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...tenantUser,
        isActive: false,
        archivedAt: new Date(),
      });
      mockPrisma.user.update.mockResolvedValue({
        ...tenantUser,
        isActive: true,
        archivedAt: null,
      });

      const result = await service.restoreUser('user-1', 'admin-1', 'admin');

      expect(result.message).toBe('ADMIN.USER_RESTORED');
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            archivedAt: null,
            archivedById: null,
            isActive: true,
          },
        }),
      );
    });

    test('rejects restoring a user that is not archived', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(tenantUser);

      await expect(
        service.restoreUser('user-1', 'admin-1', 'admin'),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.restoreUser('user-1', 'admin-1', 'admin'),
      ).rejects.toMatchObject({
        message: 'ADMIN.USER_NOT_ARCHIVED_FOR_RESTORE',
      });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    test('excludes archived users from the default list', async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.user.count.mockResolvedValue(0);

      await service.findAllUsers(1, 20);

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            archivedAt: null,
            isActive: true,
            kind: 'tenant',
          }),
        }),
      );
    });

    test('lists archived users when status=archived', async () => {
      mockPrisma.user.findMany.mockResolvedValue([]);
      mockPrisma.user.count.mockResolvedValue(0);

      await service.findAllUsers(1, 20, undefined, undefined, 'archived');

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            archivedAt: { not: null },
            kind: 'tenant',
          }),
        }),
      );
    });
  });

  describe('organizations', () => {
    test('archives an organization and invalidates the plan cache', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue(org);
      mockPrisma.organization.update.mockResolvedValue({
        ...org,
        isActive: false,
        archivedAt: new Date(),
      });

      const result = await service.archiveOrg('org-1', 'admin-1');

      expect(result.message).toBe('ADMIN.ORG_ARCHIVED');
      expect(mockPrisma.organization.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            archivedById: 'admin-1',
            isActive: false,
          }),
        }),
      );
      expect(mockOrgPlanCache.invalidate).toHaveBeenCalledWith('org-1');
    });

    test('restores an archived organization', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        ...org,
        isActive: false,
        archivedAt: new Date(),
      });
      mockPrisma.organization.update.mockResolvedValue({
        ...org,
        isActive: true,
        archivedAt: null,
      });

      const result = await service.restoreOrg('org-1');

      expect(result.message).toBe('ADMIN.ORG_RESTORED');
      expect(mockOrgPlanCache.invalidate).toHaveBeenCalledWith('org-1');
    });

    test('rejects restoring an organization that is not archived', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue(org);

      await expect(service.restoreOrg('org-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(service.restoreOrg('org-1')).rejects.toMatchObject({
        message: 'ADMIN.ORG_NOT_ARCHIVED_FOR_RESTORE',
      });
      expect(mockPrisma.organization.update).not.toHaveBeenCalled();
    });

    test('excludes archived organizations from the default list', async () => {
      mockPrisma.organization.findMany.mockResolvedValue([]);
      mockPrisma.organization.count.mockResolvedValue(0);

      await service.findAllOrgs(1, 20);

      expect(mockPrisma.organization.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            archivedAt: null,
            isActive: true,
          }),
        }),
      );
    });

    test('requires the organization to be archived before permanent delete', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue(org);

      await expect(service.removeOrg('org-1', 'master')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(service.removeOrg('org-1', 'master')).rejects.toMatchObject({
        message: 'ADMIN.ORG_NOT_ARCHIVED',
      });
      expect(mockPrisma.organization.delete).not.toHaveBeenCalled();
    });

    test('blocks permanent delete when the organization has sales history', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        ...org,
        isActive: false,
        archivedAt: new Date(),
      });
      stubNoOrgHistory();
      mockPrisma.sale.count.mockResolvedValue(2);

      await expect(service.removeOrg('org-1', 'master')).rejects.toBeInstanceOf(
        ConflictException,
      );
      await expect(service.removeOrg('org-1', 'master')).rejects.toMatchObject({
        message: 'ADMIN.ORG_HAS_HISTORY',
      });
      expect(mockPrisma.organization.delete).not.toHaveBeenCalled();
    });

    test('permanently deletes an archived organization without financial history', async () => {
      mockPrisma.organization.findUnique.mockResolvedValue({
        ...org,
        isActive: false,
        archivedAt: new Date(),
      });
      stubNoOrgHistory();
      mockPrisma.$transaction.mockImplementation(
        async (fn: (tx: Record<string, unknown>) => Promise<unknown>) =>
          fn({
            user: { updateMany: jest.fn() },
            supportImpersonationSession: { deleteMany: jest.fn() },
            supportAccessGrant: { deleteMany: jest.fn() },
            supportAccessRequest: { deleteMany: jest.fn() },
            assistantThread: { deleteMany: jest.fn() },
            generatedReport: { deleteMany: jest.fn() },
            savedReport: { deleteMany: jest.fn() },
            auditLog: { deleteMany: jest.fn() },
            syncConflict: { deleteMany: jest.fn() },
            syncCursor: { deleteMany: jest.fn() },
            stock: {
              findMany: jest.fn().mockResolvedValue([]),
              deleteMany: jest.fn(),
            },
            stockDet: { deleteMany: jest.fn() },
            product: {
              findMany: jest.fn().mockResolvedValue([]),
              deleteMany: jest.fn(),
            },
            productsExchangeRates: { deleteMany: jest.fn() },
            batch: { deleteMany: jest.fn() },
            tax: { deleteMany: jest.fn() },
            brand: { deleteMany: jest.fn() },
            category: { deleteMany: jest.fn() },
            userCompany: { deleteMany: jest.fn() },
            company: {
              findMany: jest.fn().mockResolvedValue([]),
              deleteMany: jest.fn(),
            },
            license: { deleteMany: jest.fn() },
            customer: { deleteMany: jest.fn() },
            supplier: { deleteMany: jest.fn() },
            exchangeRate: { deleteMany: jest.fn() },
            exchangeRateDay: { deleteMany: jest.fn() },
            invite: { deleteMany: jest.fn() },
            pagoMovilConfig: { deleteMany: jest.fn() },
            cashRegister: { deleteMany: jest.fn() },
            userOrganization: { deleteMany: jest.fn() },
            organization: { delete: jest.fn() },
          }),
      );

      const result = await service.removeOrg('org-1', 'master');

      expect(result.message).toBe('ADMIN.ORG_PERMANENTLY_DELETED');
      expect(mockOrgPlanCache.invalidate).toHaveBeenCalledWith('org-1');
    });
  });
});
