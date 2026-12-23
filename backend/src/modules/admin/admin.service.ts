import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../tenant/context.service';
import * as crypto from 'crypto';
import { CreateOrgDto } from './dto/create-org.dto';
import { UpdateOrgDto } from './dto/update-org.dto';
import { AssignUserOrgDto } from './dto/assign-user-org.dto';
import { CreateAdminUserDto } from './dto/create-admin-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { CreateInviteDto } from './dto/create-invite.dto';
import { assertCanAssignRole } from '../../common/auth/role-hierarchy';
import {
  TENANT_SYSTEM_ROLE_SLUG,
  assertNotPlatformUser,
  assertPlatformStaffRole,
  isPlatformKind,
  isPlatformRoleSlug,
} from '../../common/auth/user-kind';
import { EmailService } from '../../shared/mail/email.service';
import { OrgPlanCache } from '../../shared/cache/org-plan-cache.service';
import { PasswordResetService } from '../auth/password-reset.service';
import * as bcrypt from 'bcrypt';
import { PLAN_NAMES } from '../../common/plans/plan-catalog';
import { SUBSCRIPTION_STATUS, trialExpiry } from '../subscriptions/constants';
import { applyLifecycleStatusFilter } from './lifecycle-status';
import { assertCanAddMember } from '../users/org-seats';

export interface UserWithRelations {
  id: string;
  email: string;
  userName: string;
  password: string;
  firstName: string;
  lastName: string;
  idRole: string;
  mustChangePassword: boolean;
  lastLogin: Date | null;
  isActive: boolean;
  archivedAt?: Date | null;
  archivedById?: string | null;
  createdAt: Date;
  updatedAt: Date;
  currentOrganizationId: string | null;
  kind?: string;
  role: {
    id: string;
    name: string;
    slug: string;
    createdAt: Date;
    updatedAt: Date;
  };
  organizations: {
    userId: string;
    organizationId: string;
    roleId: string;
    organization: {
      id: string;
      name: string;
      slug: string;
      isActive: boolean;
      settings: string | null;
      planId: string | null;
      createdAt: Date;
      updatedAt: Date;
    };
    role: {
      id: string;
      name: string;
      slug: string;
      createdAt: Date;
      updatedAt: Date;
    };
  }[];
}

function stripPassword<T>(obj: T): T {
  const { password: _pw, ...rest } = obj as T & { password: string };
  return rest as unknown as T;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: ContextService,
    private readonly mail: EmailService,
    private readonly orgPlanCache: OrgPlanCache,
    private readonly passwordReset: PasswordResetService,
  ) {}

  // ─── Organizations ───────────────────────────

  async findAllOrgs(page = 1, limit = 20, isActive?: string, status?: string) {
    const skip = (page - 1) * limit;
    const where: Record<string, unknown> = {};
    applyLifecycleStatusFilter(where, status, isActive);
    const [data, total] = await Promise.all([
      this.prisma.organization.findMany({
        skip,
        take: limit,
        where,
        include: {
          plan: true,
          _count: { select: { userMemberships: true } },
        },
      }),
      this.prisma.organization.count({ where }),
    ]);
    return { data, total, page, limit };
  }

  async findOneOrg(id: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id },
      include: {
        plan: true,
        userMemberships: {
          include: { user: true, role: true },
        },
      },
    });
    if (!org) throw new NotFoundException('ADMIN.ORG_NOT_FOUND');
    return org;
  }

  async createOrg(dto: CreateOrgDto) {
    const slug = dto.slug ?? slugify(dto.name);

    const existing = await this.prisma.organization.findUnique({
      where: { slug },
    });
    if (existing) throw new ConflictException('ADMIN.ORG_SLUG_EXISTS');

    const defaultPlan = dto.planId
      ? await this.prisma.plan.findUnique({ where: { id: dto.planId } })
      : await this.prisma.plan.findFirst({
          where: { name: { in: [PLAN_NAMES.BASICO, 'free', 'Free'] } },
        });

    const org = await this.prisma.organization.create({
      data: {
        name: dto.name,
        slug,
        planId: defaultPlan?.id ?? dto.planId ?? null,
        isActive: dto.isActive ?? true,
        subscriptionStatus: defaultPlan
          ? SUBSCRIPTION_STATUS.TRIALING
          : SUBSCRIPTION_STATUS.INACTIVE,
        subscriptionExpiresAt: defaultPlan ? trialExpiry() : null,
        billingInterval: 'monthly',
      },
      include: { plan: true },
    });
    return { data: org, message: 'ADMIN.ORG_CREATED' };
  }

  async updateOrg(id: string, dto: UpdateOrgDto, actorSlug: string) {
    const before = await this.findOneOrg(id);

    if (before.archivedAt && dto.isActive !== undefined) {
      throw new BadRequestException('ADMIN.ORG_ARCHIVED');
    }

    if (dto.isActive !== undefined && actorSlug !== 'master') {
      throw new ForbiddenException('ADMIN.ORG_SUSPEND_MASTER_ONLY');
    }

    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.slug !== undefined) data.slug = dto.slug;
    if (dto.planId !== undefined) data.planId = dto.planId;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    if (!data.slug && data.name) {
      data.slug = slugify(data.name as string);
    }

    if (data.slug) {
      const existing = await this.prisma.organization.findUnique({
        where: { slug: data.slug as string },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException('ADMIN.ORG_SLUG_EXISTS');
      }
    }

    const org = await this.prisma.organization.update({
      where: { id },
      data,
      include: { plan: true },
    });
    await this.orgPlanCache.invalidate(id);
    return { data: org, message: 'ADMIN.ORG_UPDATED' };
  }

  async archiveOrg(id: string, actorId: string) {
    const org = await this.findOneOrg(id);
    if (org.archivedAt) {
      throw new ConflictException('ADMIN.ORG_ALREADY_ARCHIVED');
    }

    const updated = await this.prisma.organization.update({
      where: { id },
      data: {
        archivedAt: new Date(),
        archivedById: actorId,
        isActive: false,
      },
      include: { plan: true },
    });
    await this.orgPlanCache.invalidate(id);
    return { data: updated, message: 'ADMIN.ORG_ARCHIVED' };
  }

  async restoreOrg(id: string) {
    const org = await this.findOneOrg(id);
    if (!org.archivedAt) {
      throw new BadRequestException('ADMIN.ORG_NOT_ARCHIVED_FOR_RESTORE');
    }

    const updated = await this.prisma.organization.update({
      where: { id },
      data: {
        archivedAt: null,
        archivedById: null,
        isActive: true,
      },
      include: { plan: true },
    });
    await this.orgPlanCache.invalidate(id);
    return { data: updated, message: 'ADMIN.ORG_RESTORED' };
  }

  async removeOrg(id: string, actorSlug: string) {
    if (actorSlug !== 'master') {
      throw new ForbiddenException('ADMIN.ORG_PERMANENT_DELETE_MASTER_ONLY');
    }

    const org = await this.findOneOrg(id);
    if (!org.archivedAt) {
      throw new BadRequestException('ADMIN.ORG_NOT_ARCHIVED');
    }

    if (await this.orgHasFinancialHistory(id)) {
      throw new ConflictException('ADMIN.ORG_HAS_HISTORY');
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await this.deleteOrgDependents(tx, id);
        await tx.organization.delete({ where: { id } });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2003' || error.code === 'P2014')
      ) {
        throw new ConflictException('ADMIN.ORG_HAS_HISTORY');
      }
      throw error;
    }

    await this.orgPlanCache.invalidate(id);
    return { data: org, message: 'ADMIN.ORG_PERMANENTLY_DELETED' };
  }

  private async orgHasFinancialHistory(orgId: string): Promise<boolean> {
    const [
      sales,
      salesDets,
      salePayments,
      purchaseOrders,
      purchaseOrderDets,
      accountsPayable,
      accountsReceivable,
      registerSessions,
      registerSettlements,
      pagoMovilTransactions,
      subscriptionPayments,
      withholdingRecords,
    ] = await Promise.all([
      this.prisma.sale.count({ where: { organizationId: orgId } }),
      this.prisma.salesDet.count({ where: { organizationId: orgId } }),
      this.prisma.salePayment.count({ where: { organizationId: orgId } }),
      this.prisma.purchaseOrder.count({ where: { organizationId: orgId } }),
      this.prisma.purchaseOrderDet.count({ where: { organizationId: orgId } }),
      this.prisma.accountsPayable.count({ where: { organizationId: orgId } }),
      this.prisma.accountsReceivable.count({
        where: { organizationId: orgId },
      }),
      this.prisma.registerSession.count({ where: { organizationId: orgId } }),
      this.prisma.registerSettlement.count({
        where: { organizationId: orgId },
      }),
      this.prisma.pagoMovilTransaction.count({
        where: { organizationId: orgId },
      }),
      this.prisma.subscriptionPayment.count({
        where: { organizationId: orgId },
      }),
      this.prisma.withholdingRecord.count({
        where: { organizationId: orgId },
      }),
    ]);

    return (
      sales +
        salesDets +
        salePayments +
        purchaseOrders +
        purchaseOrderDets +
        accountsPayable +
        accountsReceivable +
        registerSessions +
        registerSettlements +
        pagoMovilTransactions +
        subscriptionPayments +
        withholdingRecords >
      0
    );
  }

  private async deleteOrgDependents(
    tx: Prisma.TransactionClient,
    orgId: string,
  ) {
    await tx.user.updateMany({
      where: { currentOrganizationId: orgId },
      data: { currentOrganizationId: null },
    });
    await tx.supportImpersonationSession.deleteMany({
      where: { organizationId: orgId },
    });
    await tx.supportAccessGrant.deleteMany({
      where: { organizationId: orgId },
    });
    await tx.supportAccessRequest.deleteMany({
      where: { organizationId: orgId },
    });
    await tx.assistantThread.deleteMany({ where: { organizationId: orgId } });
    await tx.generatedReport.deleteMany({ where: { organizationId: orgId } });
    await tx.savedReport.deleteMany({ where: { organizationId: orgId } });
    await tx.auditLog.deleteMany({ where: { organizationId: orgId } });
    await tx.syncConflict.deleteMany({ where: { organizationId: orgId } });
    await tx.syncCursor.deleteMany({ where: { organizationId: orgId } });

    const stocks = await tx.stock.findMany({
      where: { organizationId: orgId },
      select: { id: true },
    });
    if (stocks.length > 0) {
      await tx.stockDet.deleteMany({
        where: { idStock: { in: stocks.map((row) => row.id) } },
      });
    }
    await tx.stock.deleteMany({ where: { organizationId: orgId } });

    const products = await tx.product.findMany({
      where: { organizationId: orgId },
      select: { id: true },
    });
    if (products.length > 0) {
      await tx.productsExchangeRates.deleteMany({
        where: { idProduct: { in: products.map((row) => row.id) } },
      });
    }
    await tx.product.deleteMany({ where: { organizationId: orgId } });
    await tx.batch.deleteMany({ where: { organizationId: orgId } });
    await tx.tax.deleteMany({ where: { organizationId: orgId } });
    await tx.brand.deleteMany({ where: { organizationId: orgId } });
    await tx.category.deleteMany({ where: { organizationId: orgId } });

    const companies = await tx.company.findMany({
      where: { organizationId: orgId },
      select: { id: true },
    });
    if (companies.length > 0) {
      await tx.license.deleteMany({
        where: { idCompany: { in: companies.map((row) => row.id) } },
      });
    }
    await tx.userCompany.deleteMany({
      where: { company: { organizationId: orgId } },
    });
    await tx.company.deleteMany({ where: { organizationId: orgId } });
    await tx.customer.deleteMany({ where: { organizationId: orgId } });
    await tx.supplier.deleteMany({ where: { organizationId: orgId } });
    await tx.exchangeRate.deleteMany({ where: { organizationId: orgId } });
    await tx.exchangeRateDay.deleteMany({ where: { organizationId: orgId } });
    await tx.invite.deleteMany({ where: { organizationId: orgId } });
    await tx.pagoMovilConfig.deleteMany({ where: { organizationId: orgId } });
    await tx.cashRegister.deleteMany({ where: { organizationId: orgId } });
    await tx.userOrganization.deleteMany({
      where: { organizationId: orgId },
    });
  }

  async assignUserToOrg(
    orgId: string,
    dto: AssignUserOrgDto,
    actorSlug: string,
  ) {
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });
    if (!org) throw new NotFoundException('ADMIN.ORG_NOT_FOUND');
    if (org.archivedAt || org.isActive === false) {
      throw new BadRequestException('ADMIN.ORG_ARCHIVED');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: dto.userId },
      include: { role: true },
    });
    if (!user) throw new NotFoundException('ADMIN.USER_NOT_FOUND');
    assertNotPlatformUser(user);

    const role = await this.prisma.role.findUnique({
      where: { id: dto.roleId },
    });
    if (!role) throw new NotFoundException('ADMIN.ROLE_NOT_FOUND');
    if (role.type === 'system') {
      throw new ForbiddenException('USER.ROLE_HIERARCHY');
    }
    assertCanAssignRole(actorSlug, role.slug);

    const membership = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT id FROM organizations WHERE id = ${orgId}::uuid FOR UPDATE
      `;
      await assertCanAddMember(tx, orgId, { includePendingInvites: true });

      const existing = await tx.userOrganization.findUnique({
        where: {
          userId_organizationId: { userId: dto.userId, organizationId: orgId },
        },
      });
      if (existing) throw new ConflictException('ADMIN.USER_ALREADY_IN_ORG');

      return tx.userOrganization.create({
        data: {
          userId: dto.userId,
          organizationId: orgId,
          roleId: dto.roleId,
        },
        include: { user: true, role: true, organization: true },
      });
    });
    return { data: membership, message: 'ADMIN.USER_ASSIGNED' };
  }

  async removeUserFromOrg(orgId: string, userId: string) {
    const membership = await this.prisma.userOrganization.findUnique({
      where: { userId_organizationId: { userId, organizationId: orgId } },
    });
    if (!membership) throw new NotFoundException('ADMIN.MEMBERSHIP_NOT_FOUND');

    const oldMembership = {
      userId: membership.userId,
      organizationId: membership.organizationId,
      roleId: membership.roleId,
    };

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    const clearCurrent = user?.currentOrganizationId === orgId;

    await this.prisma.userOrganization.delete({
      where: { userId_organizationId: { userId, organizationId: orgId } },
    });

    if (clearCurrent) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { currentOrganizationId: null },
      });
    }

    return {
      data: null,
      message: 'ADMIN.USER_REMOVED',
      oldMembership,
    };
  }

  async changeUserRole(
    orgId: string,
    userId: string,
    roleId: string,
    actorSlug: string,
  ) {
    const membership = await this.prisma.userOrganization.findUnique({
      where: { userId_organizationId: { userId, organizationId: orgId } },
      include: { role: true },
    });
    if (!membership) throw new NotFoundException('ADMIN.MEMBERSHIP_NOT_FOUND');

    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
    });
    if (!role) throw new NotFoundException('ADMIN.ROLE_NOT_FOUND');
    if (role.type === 'system') {
      throw new ForbiddenException('USER.ROLE_HIERARCHY');
    }
    assertCanAssignRole(actorSlug, role.slug);
    // Cannot demote/change someone with equal-or-higher role than actor
    assertCanAssignRole(actorSlug, membership.role.slug);

    const oldRoleId = membership.roleId;
    const updated = await this.prisma.userOrganization.update({
      where: { userId_organizationId: { userId, organizationId: orgId } },
      data: { roleId },
      include: { user: true, role: true, organization: true },
    });
    return {
      data: updated,
      message: 'ADMIN.ROLE_CHANGED',
      oldRoleId,
    };
  }

  async findAllRoles() {
    const data = await this.prisma.role.findMany({
      orderBy: { level: 'desc' },
    });
    return { data, total: data.length };
  }

  // ─── Users ───────────────────────────────────

  async findAllUsers(
    page = 1,
    limit = 20,
    isActive?: string,
    organizationId?: string,
    status?: string,
    search?: string,
  ) {
    const skip = (page - 1) * limit;
    const where: Record<string, unknown> = {};
    applyLifecycleStatusFilter(where, status, isActive);
    where.kind = 'tenant';
    if (organizationId) {
      where.organizations = { some: { organizationId } };
    }
    const tokens = (search ?? '')
      .trim()
      .slice(0, 100)
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 8);
    if (tokens.length > 0) {
      where.AND = tokens.map((token) => ({
        OR: [
          { firstName: { contains: token, mode: 'insensitive' } },
          { lastName: { contains: token, mode: 'insensitive' } },
          { email: { contains: token, mode: 'insensitive' } },
          { userName: { contains: token, mode: 'insensitive' } },
        ],
      }));
    }
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        skip,
        take: limit,
        where,
        orderBy: { updatedAt: 'desc' },
        include: {
          role: true,
          organizations: {
            include: { organization: true, role: true },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      data: users.map((u: UserWithRelations) => stripPassword(u)),
      total,
      page,
      limit,
    };
  }

  async findOneUser(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        role: true,
        organizations: {
          include: { organization: true, role: true },
        },
      },
    });
    if (!user) throw new NotFoundException('ADMIN.USER_NOT_FOUND');
    return stripPassword(user);
  }

  async createUser(dto: CreateAdminUserDto, actorSlug: string) {
    const matches = await this.prisma.user.findMany({
      where: { OR: [{ userName: dto.userName }, { email: dto.email }] },
      include: { role: true },
    });
    if (matches.length > 1) {
      throw new ConflictException('USER.IDENTITY_CONFLICT');
    }

    const role = await this.prisma.role.findUnique({
      where: { id: dto.idRole },
    });
    if (!role) throw new NotFoundException('ADMIN.ROLE_NOT_FOUND');
    if (role.type === 'system' && isPlatformRoleSlug(role.slug)) {
      throw new BadRequestException('ADMIN.USE_STAFF_ENDPOINT');
    }
    assertCanAssignRole(actorSlug, role.slug);
    const systemRoleId = await this.resolveSystemRoleId(role);

    if (dto.organizationId) {
      const org = await this.prisma.organization.findUnique({
        where: { id: dto.organizationId },
      });
      if (!org) throw new NotFoundException('ADMIN.ORG_NOT_FOUND');
    }

    let orgRoleId = dto.orgRoleId ?? dto.idRole;
    if (dto.organizationId) {
      const orgRole = await this.prisma.role.findUnique({
        where: { id: orgRoleId },
      });
      if (!orgRole) throw new NotFoundException('ADMIN.ROLE_NOT_FOUND');
      if (orgRole.type === 'system') {
        throw new ForbiddenException('USER.ROLE_HIERARCHY');
      }
      assertCanAssignRole(actorSlug, orgRole.slug);
      orgRoleId = orgRole.id;
    }

    if (matches[0]) {
      return this.restoreAdminUser(
        matches[0],
        dto,
        systemRoleId,
        orgRoleId,
        actorSlug,
      );
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(dto.password, salt);

    const user = await this.prisma.user.create({
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        userName: dto.userName,
        password: hashedPassword,
        email: dto.email,
        idRole: systemRoleId,
        kind: 'tenant',
        isActive: dto.isActive ?? true,
        currentOrganizationId: dto.organizationId ?? null,
      },
      include: { role: true },
    });

    if (dto.organizationId) {
      await this.checkMaxUsers(dto.organizationId);
      await this.prisma.userOrganization.create({
        data: {
          userId: user.id,
          organizationId: dto.organizationId,
          roleId: orgRoleId,
        },
      });
    }

    return { data: stripPassword(user), message: 'ADMIN.USER_CREATED' };
  }

  private async restoreAdminUser(
    existing: {
      id: string;
      isActive: boolean;
      currentOrganizationId: string | null;
      idRole?: string;
      kind?: string | null;
      role?: { slug: string } | null;
    },
    dto: CreateAdminUserDto,
    systemRoleId: string,
    orgRoleId: string,
    actorSlug: string,
  ) {
    const membership = dto.organizationId
      ? await this.prisma.userOrganization.findUnique({
          where: {
            userId_organizationId: {
              userId: existing.id,
              organizationId: dto.organizationId,
            },
          },
        })
      : null;

    if (dto.organizationId) {
      assertNotPlatformUser(existing);
    }
    if (
      isPlatformKind(existing.kind) ||
      isPlatformRoleSlug(existing.role?.slug)
    ) {
      throw new ForbiddenException('ADMIN.USE_STAFF_ENDPOINT');
    }

    if (membership && existing.isActive) {
      throw new ConflictException('ADMIN.USER_ALREADY_IN_ORG');
    }

    if (dto.organizationId && !membership) {
      await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
          SELECT id FROM organizations WHERE id = ${dto.organizationId}::uuid FOR UPDATE
        `;
        await assertCanAddMember(tx, dto.organizationId!, {
          includePendingInvites: true,
        });
      });
    }

    // Recreate (no org) or reactivate: apply form identity. Assign-only keeps password.
    const rewriteAccount = !existing.isActive || !dto.organizationId;
    if (rewriteAccount) {
      const targetSlug =
        existing.role?.slug ??
        (
          await this.prisma.user.findUnique({
            where: { id: existing.id },
            include: { role: true },
          })
        )?.role?.slug;
      if (targetSlug) {
        assertCanAssignRole(actorSlug, targetSlug);
      }
      if (existing.isActive) {
        await this.assertLastMasterRemains(
          existing.id,
          targetSlug,
          true,
          systemRoleId,
        );
      }
    }
    if (rewriteAccount) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(dto.password, salt);
      await this.prisma.user.update({
        where: { id: existing.id },
        data: {
          firstName: dto.firstName,
          lastName: dto.lastName,
          password: hashedPassword,
          idRole: systemRoleId,
          kind: 'tenant',
          isActive: dto.isActive ?? true,
          deletedAt: null,
          archivedAt: null,
          archivedById: null,
          ...(dto.organizationId
            ? { currentOrganizationId: dto.organizationId }
            : {}),
        },
      });
    } else if (dto.organizationId && !existing.currentOrganizationId) {
      await this.prisma.user.update({
        where: { id: existing.id },
        data: { currentOrganizationId: dto.organizationId },
      });
    }

    if (dto.organizationId && !membership) {
      await this.prisma.userOrganization.create({
        data: {
          userId: existing.id,
          organizationId: dto.organizationId,
          roleId: orgRoleId,
        },
      });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: existing.id },
      include: { role: true },
    });
    if (!user) throw new NotFoundException('ADMIN.USER_NOT_FOUND');
    return { data: stripPassword(user), message: 'ADMIN.USER_CREATED' };
  }

  async updateUser(
    id: string,
    dto: UpdateUserDto,
    actorSlug: string,
    actorId: string,
  ) {
    const before = await this.findOneUser(id);
    if (isPlatformKind(before.kind) || isPlatformRoleSlug(before.role?.slug)) {
      throw new BadRequestException('ADMIN.USE_STAFF_ENDPOINT');
    }
    const touchesPrivilege =
      dto.isActive !== undefined || dto.roleId !== undefined;

    if (touchesPrivilege && before.role?.slug) {
      assertCanAssignRole(actorSlug, before.role.slug);
    }

    const data: Record<string, unknown> = {};
    if (dto.isActive !== undefined) {
      if (before.archivedAt) {
        throw new BadRequestException('ADMIN.USER_ARCHIVED');
      }
      data.isActive = dto.isActive;
    }

    let nextSystemRoleId: string | undefined;
    if (dto.roleId !== undefined) {
      const role = await this.prisma.role.findUnique({
        where: { id: dto.roleId },
      });
      if (!role) throw new NotFoundException('ADMIN.ROLE_NOT_FOUND');
      if (role.type === 'system' && isPlatformRoleSlug(role.slug)) {
        throw new BadRequestException('ADMIN.USE_STAFF_ENDPOINT');
      }
      assertCanAssignRole(actorSlug, role.slug);
      nextSystemRoleId = await this.resolveSystemRoleId(role);
      data.idRole = nextSystemRoleId;
    }

    this.assertNotSelfLockout(
      actorId,
      id,
      dto.isActive,
      before.idRole,
      nextSystemRoleId,
    );
    await this.assertLastMasterRemains(
      id,
      before.role?.slug,
      dto.isActive ?? before.isActive,
      nextSystemRoleId ?? before.idRole,
    );

    const user = await this.prisma.user.update({
      where: { id },
      data,
      include: {
        role: true,
        organizations: {
          include: { organization: true, role: true },
        },
      },
    });
    return { data: stripPassword(user), message: 'ADMIN.USER_UPDATED' };
  }

  async requestUserPasswordReset(id: string, actorSlug: string) {
    const user = await this.findOneUser(id);
    if (user.archivedAt) {
      throw new BadRequestException('ADMIN.USER_ARCHIVED');
    }
    if (user.role?.slug) {
      assertCanAssignRole(actorSlug, user.role.slug);
    }

    const { emailSent } = await this.passwordReset.issueForUser({
      id: user.id,
      email: user.email,
      isActive: user.isActive,
    });
    if (!emailSent) {
      throw new BadRequestException('ADMIN.PASSWORD_RESET_EMAIL_FAILED');
    }

    return {
      data: {
        id: user.id,
        userName: user.userName,
        email: user.email,
      },
      message: 'ADMIN.PASSWORD_RESET_SENT',
    };
  }

  async deactivateUser(id: string, actorId: string, actorSlug: string) {
    const user = await this.findOneUser(id);
    if (isPlatformKind(user.kind) || isPlatformRoleSlug(user.role?.slug)) {
      throw new BadRequestException('ADMIN.USE_STAFF_ENDPOINT');
    }
    if (user.role?.slug) {
      assertCanAssignRole(actorSlug, user.role.slug);
    }
    this.assertNotSelfLockout(actorId, id, false, user.idRole, user.idRole);
    await this.assertLastMasterRemains(id, user.role?.slug, false, user.idRole);
    await this.prisma.user.update({
      where: { id },
      data: { isActive: false },
    });
    return { data: stripPassword(user), message: 'ADMIN.USER_DELETED' };
  }

  async archiveUser(id: string, actorId: string, actorSlug: string) {
    const user = await this.findOneUser(id);
    if (isPlatformKind(user.kind) || isPlatformRoleSlug(user.role?.slug)) {
      throw new BadRequestException('ADMIN.USE_STAFF_ENDPOINT');
    }
    if (user.archivedAt) {
      throw new ConflictException('ADMIN.USER_ALREADY_ARCHIVED');
    }
    if (user.role?.slug) {
      assertCanAssignRole(actorSlug, user.role.slug);
    }
    this.assertNotSelfLockout(actorId, id, false, user.idRole, user.idRole);
    await this.assertLastMasterRemains(id, user.role?.slug, false, user.idRole);

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        archivedAt: new Date(),
        archivedById: actorId,
        isActive: false,
      },
      include: {
        role: true,
        organizations: {
          include: { organization: true, role: true },
        },
      },
    });
    await this.prisma.refreshToken.deleteMany({ where: { userId: id } });
    return { data: stripPassword(updated), message: 'ADMIN.USER_ARCHIVED' };
  }

  async restoreUser(id: string, actorId: string, actorSlug: string) {
    const user = await this.findOneUser(id);
    if (isPlatformKind(user.kind) || isPlatformRoleSlug(user.role?.slug)) {
      throw new BadRequestException('ADMIN.USE_STAFF_ENDPOINT');
    }
    if (!user.archivedAt) {
      throw new BadRequestException('ADMIN.USER_NOT_ARCHIVED_FOR_RESTORE');
    }
    if (user.role?.slug) {
      assertCanAssignRole(actorSlug, user.role.slug);
    }
    this.assertNotSelfLockout(actorId, id, true, user.idRole, user.idRole);

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        archivedAt: null,
        archivedById: null,
        isActive: true,
      },
      include: {
        role: true,
        organizations: {
          include: { organization: true, role: true },
        },
      },
    });
    return { data: stripPassword(updated), message: 'ADMIN.USER_RESTORED' };
  }

  async permanentlyDeleteUser(id: string, actorId: string, actorSlug: string) {
    if (actorSlug !== 'master') {
      throw new ForbiddenException('ADMIN.PERMANENT_DELETE_MASTER_ONLY');
    }
    if (actorId === id) {
      throw new ForbiddenException('ADMIN.SELF_PERMANENT_DELETE');
    }

    const user = await this.findOneUser(id);
    if (!user.archivedAt) {
      throw new BadRequestException('ADMIN.USER_NOT_ARCHIVED');
    }
    await this.assertLastMasterRemains(id, user.role?.slug, false, user.idRole);
    await this.assertMasterRemainsAfterPermanentDelete(id, user.role?.slug);

    if (await this.userHasTransactionalHistory(id)) {
      throw new ConflictException('ADMIN.USER_HAS_HISTORY');
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.refreshToken.deleteMany({ where: { userId: id } });
        await tx.passwordResetToken.deleteMany({ where: { userId: id } });
        await tx.userOrganization.deleteMany({ where: { userId: id } });
        await tx.invite.deleteMany({ where: { invitedById: id } });
        await tx.assistantThread.deleteMany({ where: { userId: id } });
        await tx.generatedReport.deleteMany({ where: { userId: id } });
        await tx.supportAccessRequest.deleteMany({
          where: { OR: [{ requestedById: id }, { targetUserId: id }] },
        });
        await tx.user.delete({ where: { id } });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2003' || error.code === 'P2014')
      ) {
        throw new ConflictException('ADMIN.USER_HAS_HISTORY');
      }
      throw error;
    }

    return { data: user, message: 'ADMIN.USER_PERMANENTLY_DELETED' };
  }

  private async userHasTransactionalHistory(userId: string): Promise<boolean> {
    const [
      registerSessions,
      settlements,
      pagoMovilTransactions,
      reviewedPayments,
      approvalsPerformed,
      approvalsApproved,
    ] = await Promise.all([
      this.prisma.registerSession.count({ where: { userId } }),
      this.prisma.registerSettlement.count({ where: { closedById: userId } }),
      this.prisma.pagoMovilTransaction.count({ where: { userId } }),
      this.prisma.subscriptionPayment.count({ where: { reviewedBy: userId } }),
      this.prisma.adminApproval.count({ where: { performedById: userId } }),
      this.prisma.adminApproval.count({ where: { approvedById: userId } }),
    ]);

    return (
      registerSessions +
        settlements +
        pagoMovilTransactions +
        reviewedPayments +
        approvalsPerformed +
        approvalsApproved >
      0
    );
  }

  private assertNotSelfLockout(
    actorId: string,
    targetId: string,
    nextIsActive: boolean | undefined,
    currentRoleId: string,
    nextRoleId: string | undefined,
  ) {
    if (actorId !== targetId) return;
    const deactivating = nextIsActive === false;
    const demoting = nextRoleId !== undefined && nextRoleId !== currentRoleId;
    if (deactivating || demoting) {
      throw new ForbiddenException('ADMIN.SELF_LOCKOUT');
    }
  }

  private async assertLastMasterRemains(
    targetId: string,
    currentSlug: string | undefined,
    nextIsActive: boolean,
    nextRoleId: string,
  ) {
    if (currentSlug !== 'master') return;

    const nextRole = await this.prisma.role.findUnique({
      where: { id: nextRoleId },
    });
    const staysActiveMaster = nextIsActive && nextRole?.slug === 'master';
    if (staysActiveMaster) return;

    const activeMasters = await this.prisma.user.count({
      where: {
        isActive: true,
        deletedAt: null,
        role: { slug: 'master' },
      },
    });
    const target = await this.prisma.user.findUnique({
      where: { id: targetId },
      select: { isActive: true },
    });
    const targetIsActiveMaster = Boolean(target?.isActive);
    if (targetIsActiveMaster && activeMasters <= 1) {
      throw new ForbiddenException('ADMIN.LAST_MASTER');
    }
  }

  private async assertMasterRemainsAfterPermanentDelete(
    targetId: string,
    currentSlug: string | undefined,
  ) {
    if (currentSlug !== 'master') return;
    const otherMasters = await this.prisma.user.count({
      where: {
        id: { not: targetId },
        deletedAt: null,
        role: { slug: 'master' },
      },
    });
    if (otherMasters < 1) {
      throw new ForbiddenException('ADMIN.LAST_MASTER');
    }
  }

  // ─── Platform staff ──────────────────────────

  async findAllStaff(page = 1, limit = 20, isActive?: string) {
    const skip = (page - 1) * limit;
    const where: Record<string, unknown> = { kind: 'platform' };
    if (isActive === 'true' || isActive === undefined) where.isActive = true;
    else if (isActive === 'false') where.isActive = false;
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        skip,
        take: limit,
        where,
        orderBy: { updatedAt: 'desc' },
        include: { role: true },
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      data: users.map((u) => stripPassword(u)),
      total,
      page,
      limit,
    };
  }

  async findOneStaff(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!user || user.kind !== 'platform') {
      throw new NotFoundException('ADMIN.STAFF_NOT_FOUND');
    }
    return stripPassword(user);
  }

  async createStaff(dto: CreateAdminUserDto, actorSlug: string) {
    if (dto.organizationId) {
      throw new ForbiddenException('ADMIN.PLATFORM_USER_ORG_FORBIDDEN');
    }

    const matches = await this.prisma.user.findMany({
      where: { OR: [{ userName: dto.userName }, { email: dto.email }] },
      include: { role: true },
    });
    if (matches.length > 1) {
      throw new ConflictException('USER.IDENTITY_CONFLICT');
    }

    const role = await this.prisma.role.findUnique({
      where: { id: dto.idRole },
    });
    if (!role) throw new NotFoundException('ADMIN.ROLE_NOT_FOUND');
    assertPlatformStaffRole(role);
    assertCanAssignRole(actorSlug, role.slug);

    if (matches[0]) {
      return this.restoreStaff(matches[0], dto, role.id, actorSlug);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(dto.password, salt);
    const user = await this.prisma.user.create({
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        userName: dto.userName,
        password: hashedPassword,
        email: dto.email,
        idRole: role.id,
        kind: 'platform',
        isActive: dto.isActive ?? true,
        currentOrganizationId: null,
      },
      include: { role: true },
    });
    return { data: stripPassword(user), message: 'ADMIN.STAFF_CREATED' };
  }

  private async restoreStaff(
    existing: {
      id: string;
      isActive: boolean;
      kind?: string | null;
      role?: { slug: string } | null;
    },
    dto: CreateAdminUserDto,
    systemRoleId: string,
    actorSlug: string,
  ) {
    if (existing.isActive && existing.kind === 'platform') {
      throw new ConflictException('ADMIN.STAFF_EXISTS');
    }
    if (existing.kind === 'tenant' && existing.isActive) {
      throw new ConflictException('USER.IDENTITY_CONFLICT');
    }

    const targetSlug = existing.role?.slug;
    if (targetSlug) {
      assertCanAssignRole(actorSlug, targetSlug);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(dto.password, salt);
    await this.prisma.userOrganization.deleteMany({
      where: { userId: existing.id },
    });
    await this.prisma.user.update({
      where: { id: existing.id },
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        password: hashedPassword,
        idRole: systemRoleId,
        kind: 'platform',
        isActive: dto.isActive ?? true,
        deletedAt: null,
        archivedAt: null,
        archivedById: null,
        currentOrganizationId: null,
      },
    });

    const user = await this.prisma.user.findUnique({
      where: { id: existing.id },
      include: { role: true },
    });
    if (!user) throw new NotFoundException('ADMIN.STAFF_NOT_FOUND');
    return { data: stripPassword(user), message: 'ADMIN.STAFF_CREATED' };
  }

  async updateStaff(
    id: string,
    dto: UpdateUserDto,
    actorSlug: string,
    actorId: string,
  ) {
    const before = await this.findOneStaff(id);
    const touchesPrivilege =
      dto.isActive !== undefined || dto.roleId !== undefined;

    if (touchesPrivilege && before.role?.slug) {
      assertCanAssignRole(actorSlug, before.role.slug);
    }

    const data: Record<string, unknown> = {
      kind: 'platform',
      currentOrganizationId: null,
    };
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    let nextSystemRoleId: string | undefined;
    if (dto.roleId !== undefined) {
      const role = await this.prisma.role.findUnique({
        where: { id: dto.roleId },
      });
      if (!role) throw new NotFoundException('ADMIN.ROLE_NOT_FOUND');
      assertPlatformStaffRole(role);
      assertCanAssignRole(actorSlug, role.slug);
      nextSystemRoleId = role.id;
      data.idRole = nextSystemRoleId;
    }

    this.assertNotSelfLockout(
      actorId,
      id,
      dto.isActive,
      before.idRole,
      nextSystemRoleId,
    );
    await this.assertLastMasterRemains(
      id,
      before.role?.slug,
      dto.isActive ?? before.isActive,
      nextSystemRoleId ?? before.idRole,
    );

    await this.prisma.userOrganization.deleteMany({ where: { userId: id } });
    const user = await this.prisma.user.update({
      where: { id },
      data,
      include: { role: true },
    });
    return { data: stripPassword(user), message: 'ADMIN.STAFF_UPDATED' };
  }

  async deactivateStaff(id: string, actorId: string, actorSlug: string) {
    const user = await this.findOneStaff(id);
    if (user.role?.slug) {
      assertCanAssignRole(actorSlug, user.role.slug);
    }
    this.assertNotSelfLockout(actorId, id, false, user.idRole, user.idRole);
    await this.assertLastMasterRemains(id, user.role?.slug, false, user.idRole);
    await this.prisma.user.update({
      where: { id },
      data: { isActive: false },
    });
    return { data: user, message: 'ADMIN.STAFF_DELETED' };
  }

  async permanentlyDeleteStaff(id: string, actorId: string, actorSlug: string) {
    await this.findOneStaff(id);
    return this.permanentlyDeleteUser(id, actorId, actorSlug);
  }

  // ─── Plans ───────────────────────────────────

  async findAllPlans(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.plan.findMany({ skip, take: limit }),
      this.prisma.plan.count(),
    ]);
    return { data, total, page, limit };
  }

  async findOnePlan(id: string) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) throw new NotFoundException('ADMIN.PLAN_NOT_FOUND');
    return plan;
  }

  async createPlan(dto: CreatePlanDto) {
    const plan = await this.prisma.plan.create({
      data: {
        name: dto.name,
        label: dto.label,
        amount: dto.amount,
        annualAmount: dto.annualAmount ?? null,
        currency: dto.currency ?? 'usd',
        interval: dto.interval,
        features: dto.features ?? '',
        maxUsers: dto.maxUsers ?? 5,
        maxCashRegisters:
          dto.maxCashRegisters === undefined ? 1 : dto.maxCashRegisters,
        isActive: dto.isActive ?? true,
      },
    });
    return { data: plan, message: 'ADMIN.PLAN_CREATED' };
  }

  async updatePlan(id: string, dto: UpdatePlanDto) {
    await this.findOnePlan(id);

    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.label !== undefined) data.label = dto.label;
    if (dto.amount !== undefined) data.amount = dto.amount;
    if (dto.annualAmount !== undefined) data.annualAmount = dto.annualAmount;
    if (dto.currency !== undefined) data.currency = dto.currency;
    if (dto.interval !== undefined) data.interval = dto.interval;
    if (dto.features !== undefined) data.features = dto.features;
    if (dto.maxUsers !== undefined) data.maxUsers = dto.maxUsers;
    if (dto.maxCashRegisters !== undefined)
      data.maxCashRegisters = dto.maxCashRegisters;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    const plan = await this.prisma.plan.update({
      where: { id },
      data,
    });
    if (dto.name !== undefined || dto.features !== undefined) {
      await this.invalidateOrgsOnPlan(id);
    }
    return { data: plan, message: 'ADMIN.PLAN_UPDATED' };
  }

  async removePlan(id: string) {
    const plan = await this.findOnePlan(id);
    await this.prisma.plan.update({
      where: { id },
      data: { isActive: false },
    });
    return { data: plan, message: 'ADMIN.PLAN_DELETED' };
  }

  // ─── Max Users ───────────────────────────────

  /** Plan name and feature list are copied into `plan:${orgId}`. */
  private async invalidateOrgsOnPlan(planId: string): Promise<void> {
    const orgs = await this.prisma.organization.findMany({
      where: { planId },
      select: { id: true },
    });
    await this.orgPlanCache.invalidateMany(orgs.map((row) => row.id));
  }

  /** Org roles belong on membership, not User.idRole (JWT @MinLevel). */
  private async resolveSystemRoleId(role: {
    id: string;
    type: string;
  }): Promise<string> {
    if (role.type === 'system') return role.id;
    const memberSystemRole = await this.prisma.role.findFirst({
      where: { slug: TENANT_SYSTEM_ROLE_SLUG },
    });
    if (!memberSystemRole) {
      throw new NotFoundException('ADMIN.ROLE_NOT_FOUND');
    }
    return memberSystemRole.id;
  }

  private async checkMaxUsers(organizationId: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT id FROM organizations WHERE id = ${organizationId}::uuid FOR UPDATE
      `;
      await assertCanAddMember(tx, organizationId, {
        includePendingInvites: true,
      });
    });
  }

  // ─── Invites ─────────────────────────────────

  async findAllInvites(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.invite.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          organization: true,
          role: true,
          invitedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      }),
      this.prisma.invite.count(),
    ]);
    return { data, total, page, limit };
  }

  async createInvite(dto: CreateInviteDto, invitedById: string) {
    await this.checkMaxUsers(dto.organizationId);

    const role = await this.prisma.role.findUnique({
      where: { id: dto.roleId },
    });
    if (!role) throw new NotFoundException('ADMIN.ROLE_NOT_FOUND');
    if (role.type !== 'org') {
      throw new BadRequestException('ADMIN.INVITE_ORG_ROLE_REQUIRED');
    }

    const code = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invite = await this.prisma.invite.create({
      data: {
        code,
        email: dto.email,
        organizationId: dto.organizationId,
        roleId: dto.roleId,
        invitedById,
        expiresAt,
      },
      include: { organization: true, role: true },
    });

    const frontendUrl = (
      process.env.FRONTEND_URL ?? 'http://localhost:3000'
    ).replace(/\/$/, '');
    const inviteUrl = `${frontendUrl}/invite/?code=${encodeURIComponent(invite.code)}`;

    const emailSent = await this.mail.sendInvite({
      to: invite.email,
      organizationName: invite.organization.name,
      roleName: invite.role.name,
      inviteUrl,
      expiresAt: invite.expiresAt,
    });

    return {
      data: { ...invite, emailSent, inviteUrl },
      message: emailSent
        ? 'ADMIN.INVITE_CREATED_EMAILED'
        : 'ADMIN.INVITE_CREATED',
    };
  }

  async removeInvite(id: string) {
    const invite = await this.prisma.invite.findUnique({ where: { id } });
    if (!invite) throw new NotFoundException('ADMIN.INVITE_NOT_FOUND');

    await this.prisma.invite.delete({ where: { id } });
    return { data: invite, message: 'ADMIN.INVITE_DELETED' };
  }
}
