import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';

/** Active memberships occupy a plan seat; inactive members free theirs. */
export async function countActiveMembers(
  prisma: PrismaService,
  organizationId: string,
): Promise<number> {
  return prisma.userOrganization.count({
    where: { organizationId, user: { isActive: true } },
  });
}

export async function countPendingInvites(
  prisma: PrismaService,
  organizationId: string,
): Promise<number> {
  return prisma.invite.count({
    where: {
      organizationId,
      used: false,
      expiresAt: { gt: new Date() },
    },
  });
}

export async function assertCanAddMember(
  prisma: PrismaService,
  organizationId: string,
  options?: { includePendingInvites?: boolean },
): Promise<void> {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    include: { plan: true },
  });
  if (!org?.plan) return;

  const active = await countActiveMembers(prisma, organizationId);
  const pending = options?.includePendingInvites
    ? await countPendingInvites(prisma, organizationId)
    : 0;
  if (active + pending >= org.plan.maxUsers) {
    throw new ForbiddenException('ADMIN.MAX_USERS_REACHED');
  }
}
