import { ForbiddenException } from '@nestjs/common';
import {
  listAccessibleCompanies,
  resolveActiveCompanyId,
} from '../company-access';

describe('company access', () => {
  const orgId = 'org-1';
  const userId = 'user-1';
  const companyA = { id: 'co-a', name: 'A', taxId: 'J-1' };
  const companyB = { id: 'co-b', name: 'B', taxId: 'J-2' };

  const prisma = {
    company: { findMany: jest.fn() },
    userCompany: { findMany: jest.fn() },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.company.findMany.mockResolvedValue([companyA, companyB]);
  });

  it('lets an executive access every company in the organization', async () => {
    const rows = await listAccessibleCompanies(prisma as never, {
      userId,
      organizationId: orgId,
      orgRole: 'executive',
    });
    expect(rows.map((row) => row.id)).toEqual(['co-a', 'co-b']);
    expect(prisma.userCompany.findMany).not.toHaveBeenCalled();
  });

  it('lets a manager switch between assigned companies', async () => {
    prisma.userCompany.findMany.mockResolvedValue([
      { companyId: 'co-a', isDefault: true },
      { companyId: 'co-b', isDefault: false },
    ]);
    const rows = await listAccessibleCompanies(prisma as never, {
      userId,
      organizationId: orgId,
      orgRole: 'manager',
    });
    expect(rows.map((row) => row.id)).toEqual(['co-a', 'co-b']);
  });

  it('lets a manager activate either assigned company', async () => {
    prisma.userCompany.findMany.mockResolvedValue([
      { companyId: 'co-a', isDefault: true },
      { companyId: 'co-b', isDefault: false },
    ]);
    await expect(
      resolveActiveCompanyId(prisma as never, {
        userId,
        organizationId: orgId,
        orgRole: 'manager',
        requestedCompanyId: 'co-b',
        explicit: true,
      }),
    ).resolves.toBe('co-b');
  });

  it('rejects a spoofed company the user is not assigned to', async () => {
    prisma.userCompany.findMany.mockResolvedValue([
      { companyId: 'co-a', isDefault: true },
    ]);
    await expect(
      resolveActiveCompanyId(prisma as never, {
        userId,
        organizationId: orgId,
        orgRole: 'manager',
        requestedCompanyId: 'co-b',
        explicit: true,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('falls back to every company when a member has no UserCompany rows', async () => {
    prisma.userCompany.findMany.mockResolvedValue([]);
    const rows = await listAccessibleCompanies(prisma as never, {
      userId,
      organizationId: orgId,
      orgRole: 'employee',
    });
    expect(rows).toHaveLength(2);
  });
});
