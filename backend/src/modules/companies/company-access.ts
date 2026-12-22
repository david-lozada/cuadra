import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';

export interface AccessibleCompany {
  id: string;
  name: string;
  taxId: string;
  isDefault: boolean;
}

const EXECUTIVE_LEVEL = 80;

export async function listAccessibleCompanies(
  prisma: PrismaService,
  input: {
    userId: string;
    organizationId: string;
    orgRole?: string;
  },
): Promise<AccessibleCompany[]> {
  const companies = await prisma.company.findMany({
    where: { organizationId: input.organizationId, deletedAt: null },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, name: true, taxId: true },
  });
  if (companies.length === 0) return [];

  const isExecutive = (input.orgRole ?? '') === 'executive';
  if (isExecutive) {
    return companies.map((company, index) => ({
      ...company,
      isDefault: index === 0,
    }));
  }

  const assignments = await prisma.userCompany.findMany({
    where: {
      userId: input.userId,
      company: { organizationId: input.organizationId, deletedAt: null },
    },
    select: { companyId: true, isDefault: true },
  });

  if (assignments.length === 0) {
    // Backward compatible: members without explicit rows can operate in every company.
    return companies.map((company, index) => ({
      ...company,
      isDefault: index === 0,
    }));
  }

  const assigned = new Map(
    assignments.map((row) => [row.companyId, row.isDefault]),
  );
  return companies
    .filter((company) => assigned.has(company.id))
    .map((company) => ({
      ...company,
      isDefault: assigned.get(company.id) === true,
    }));
}

export async function resolveActiveCompanyId(
  prisma: PrismaService,
  input: {
    userId: string;
    organizationId: string;
    orgRole?: string;
    requestedCompanyId?: string;
    explicit: boolean;
  },
): Promise<string | undefined> {
  const accessible = await listAccessibleCompanies(prisma, input);
  if (accessible.length === 0) {
    if (input.explicit && input.requestedCompanyId) {
      throw new ForbiddenException('COMPANY.ACCESS_DENIED');
    }
    return undefined;
  }

  if (input.requestedCompanyId) {
    const match = accessible.find(
      (company) => company.id === input.requestedCompanyId,
    );
    if (!match) {
      throw new ForbiddenException('COMPANY.ACCESS_DENIED');
    }
    return match.id;
  }

  return (
    accessible.find((company) => company.isDefault)?.id ?? accessible[0]?.id
  );
}

export function readRequestedCompanyId(req: {
  headers: Record<string, string | string[] | undefined>;
}): { companyId?: string; explicit: boolean } {
  const raw = req.headers['x-company-id'];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value === 'string' && value.trim()) {
    return { companyId: value.trim(), explicit: true };
  }
  return { explicit: false };
}

export function isExecutiveRole(orgRole?: string): boolean {
  return orgRole === 'executive';
}

export { EXECUTIVE_LEVEL };
