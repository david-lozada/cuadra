import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../../modules/tenant/context.service';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { Prisma } from '@prisma/client';
import { listAccessibleCompanies, isExecutiveRole } from './company-access';
import { AssignUserCompaniesDto } from './dto/assign-company-users.dto';

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contextService: ContextService,
  ) {}

  private getOrgId(): string {
    const orgId = this.contextService.getCurrent()?.organizationId;
    if (!orgId) {
      throw new ForbiddenException();
    }
    return orgId;
  }

  private getActor() {
    const ctx = this.contextService.getCurrent();
    if (!ctx?.organizationId || !ctx.userId) {
      throw new ForbiddenException();
    }
    return ctx;
  }

  async create(dto: CreateCompanyDto) {
    const organizationId = this.getOrgId();
    const existingCount = await this.prisma.company.count({
      where: { organizationId, deletedAt: null },
    });
    const company = await this.prisma.company.create({
      data: {
        ...dto,
        organizationId,
      } as unknown as Prisma.CompanyCreateInput,
    });

    if (existingCount === 0) {
      await this.backfillPrimaryCompany(organizationId, company.id);
    }

    const members = await this.prisma.userOrganization.findMany({
      where: { organizationId, isActive: true },
      include: { role: { select: { slug: true } } },
    });
    for (const member of members) {
      if (member.role.slug === 'executive') {
        await this.prisma.userCompany.upsert({
          where: {
            userId_companyId: { userId: member.userId, companyId: company.id },
          },
          create: {
            userId: member.userId,
            companyId: company.id,
            isDefault: existingCount === 0,
          },
          update: {},
        });
      }
    }

    return { data: company, message: 'COMPANY.CREATED' };
  }

  async findAll(page = 1, limit = 20) {
    const ctx = this.getActor();
    const skip = (page - 1) * limit;
    const accessible = await listAccessibleCompanies(this.prisma, {
      userId: ctx.userId!,
      organizationId: ctx.organizationId,
      orgRole: ctx.orgRole,
    });
    const ids = accessible.map((company) => company.id);
    const where = {
      organizationId: ctx.organizationId,
      ...(isExecutiveRole(ctx.orgRole) ? {} : { id: { in: ids } }),
    };
    const [data, total] = await Promise.all([
      this.prisma.company.findMany({ where, skip, take: limit }),
      this.prisma.company.count({ where }),
    ]);
    return { data, total, page, limit };
  }

  async findMine() {
    const ctx = this.getActor();
    const data = await listAccessibleCompanies(this.prisma, {
      userId: ctx.userId!,
      organizationId: ctx.organizationId,
      orgRole: ctx.orgRole,
    });
    return { data };
  }

  async findOne(id: string) {
    const ctx = this.getActor();
    const company = await this.prisma.company.findFirst({
      where: { id, organizationId: ctx.organizationId },
    });
    if (!company) throw new NotFoundException('COMPANY.NOT_FOUND');
    if (!isExecutiveRole(ctx.orgRole)) {
      const accessible = await listAccessibleCompanies(this.prisma, {
        userId: ctx.userId!,
        organizationId: ctx.organizationId,
        orgRole: ctx.orgRole,
      });
      if (!accessible.some((row) => row.id === id)) {
        throw new ForbiddenException('COMPANY.ACCESS_DENIED');
      }
    }
    return company;
  }

  async update(id: string, dto: UpdateCompanyDto) {
    await this.findOne(id);
    const company = await this.prisma.company.update({
      where: { id },
      data: dto,
    });
    return { data: company, message: 'COMPANY.UPDATED' };
  }

  async remove(id: string) {
    const company = await this.findOne(id);
    await this.prisma.userCompany.deleteMany({ where: { companyId: id } });
    await this.prisma.company.delete({ where: { id } });
    return { data: company, message: 'COMPANY.DELETED' };
  }

  async listUserCompanies(userId: string) {
    const organizationId = this.getOrgId();
    await this.requireOrgMember(userId, organizationId);
    const actor = this.getActor();
    const accessible = await listAccessibleCompanies(this.prisma, {
      userId: actor.userId!,
      organizationId,
      orgRole: actor.orgRole,
    });
    const accessibleIds = accessible.map((company) => company.id);
    const rows = await this.prisma.userCompany.findMany({
      where: {
        userId,
        company: { organizationId, deletedAt: null },
        ...(isExecutiveRole(actor.orgRole)
          ? {}
          : { companyId: { in: accessibleIds } }),
      },
      include: { company: { select: { id: true, name: true, taxId: true } } },
    });
    return {
      data: rows.map((row) => ({
        companyId: row.companyId,
        isDefault: row.isDefault,
        company: row.company,
      })),
    };
  }

  async setUserCompanies(userId: string, dto: AssignUserCompaniesDto) {
    const organizationId = this.getOrgId();
    const membership = await this.requireOrgMember(userId, organizationId);
    if (membership.role.slug === 'executive') {
      throw new BadRequestException('COMPANY.EXECUTIVE_ALL_COMPANIES');
    }

    const uniqueIds = [...new Set(dto.companyIds)];
    const actor = this.getActor();
    const accessible = await listAccessibleCompanies(this.prisma, {
      userId: actor.userId!,
      organizationId,
      orgRole: actor.orgRole,
    });
    const accessibleIds = new Set(accessible.map((company) => company.id));
    if (uniqueIds.some((id) => !accessibleIds.has(id))) {
      throw new ForbiddenException('COMPANY.ACCESS_DENIED');
    }

    if (uniqueIds.length > 0) {
      const companies = await this.prisma.company.findMany({
        where: {
          id: { in: uniqueIds },
          organizationId,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (companies.length !== uniqueIds.length) {
        throw new NotFoundException('COMPANY.NOT_FOUND');
      }
    } else if (accessible.length > 0) {
      throw new BadRequestException('COMPANY.ASSIGNMENT_REQUIRED');
    }

    const existing = await this.prisma.userCompany.findMany({
      where: {
        userId,
        company: { organizationId, deletedAt: null },
      },
      select: { companyId: true, isDefault: true },
    });
    const preserved = isExecutiveRole(actor.orgRole)
      ? []
      : existing
          .map((row) => row.companyId)
          .filter((companyId) => !accessibleIds.has(companyId));
    const nextIds = [...new Set([...preserved, ...uniqueIds])];

    const defaultCompanyId =
      dto.defaultCompanyId && nextIds.includes(dto.defaultCompanyId)
        ? dto.defaultCompanyId
        : (nextIds.find((id) =>
            existing.some((row) => row.companyId === id && row.isDefault),
          ) ?? nextIds[0]);

    await this.prisma.$transaction(async (tx) => {
      await tx.userCompany.deleteMany({
        where: {
          userId,
          company: { organizationId },
        },
      });
      if (nextIds.length > 0) {
        await tx.userCompany.createMany({
          data: nextIds.map((companyId) => ({
            userId,
            companyId,
            isDefault: companyId === defaultCompanyId,
          })),
        });
      }
    });

    return this.listUserCompanies(userId);
  }

  async listCompanyUsers(companyId: string) {
    await this.findOne(companyId);
    const rows = await this.prisma.userCompany.findMany({
      where: { companyId },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            userName: true,
          },
        },
      },
    });
    return { data: rows };
  }

  async assignCompanyUser(
    companyId: string,
    userId: string,
    isDefault = false,
  ) {
    const organizationId = this.getOrgId();
    await this.findOne(companyId);
    const membership = await this.requireOrgMember(userId, organizationId);
    if (membership.role.slug === 'executive') {
      throw new BadRequestException('COMPANY.EXECUTIVE_ALL_COMPANIES');
    }
    const row = await this.prisma.userCompany.upsert({
      where: { userId_companyId: { userId, companyId } },
      create: { userId, companyId, isDefault },
      update: { isDefault },
    });
    return { data: row, message: 'COMPANY.USER_ASSIGNED' };
  }

  async unassignCompanyUser(companyId: string, userId: string) {
    await this.findOne(companyId);
    await this.prisma.userCompany.deleteMany({
      where: { companyId, userId },
    });
    return { data: { companyId, userId }, message: 'COMPANY.USER_UNASSIGNED' };
  }

  private async requireOrgMember(userId: string, organizationId: string) {
    const membership = await this.prisma.userOrganization.findUnique({
      where: { userId_organizationId: { userId, organizationId } },
      include: { role: true },
    });
    if (!membership) throw new NotFoundException('USER.NOT_FOUND');
    return membership;
  }

  private async backfillPrimaryCompany(
    organizationId: string,
    companyId: string,
  ) {
    await this.prisma.sale.updateMany({
      where: { organizationId, companyId: null },
      data: { companyId },
    });
    await this.prisma.cashRegister.updateMany({
      where: { organizationId, companyId: null },
      data: { companyId },
    });
    await this.prisma.registerSession.updateMany({
      where: { organizationId, companyId: null },
      data: { companyId },
    });
    await this.prisma.stock.updateMany({
      where: { organizationId, companyId: null },
      data: { companyId },
    });
  }
}
