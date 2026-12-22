import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';

type SeatClient = PrismaService | Prisma.TransactionClient;

/** Active org memberships occupy a plan seat; inactive memberships free theirs. */
export async function countActiveMembers(
  prisma: SeatClient,
  organizationId: string,
): Promise<number> {
  return prisma.userOrganization.count({
    where: {
      organizationId,
      isActive: true,
      user: { isActive: true, archivedAt: null },
    },
  });
}

export async function countPendingInvites(
  prisma: SeatClient,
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
  prisma: SeatClient,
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

/**
 * Serialize seat checks for an organization so concurrent adds cannot exceed maxUsers.
 */
export async function withOrgSeatLock<T>(
  prisma: PrismaService,
  organizationId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      SELECT id FROM organizations WHERE id = ${organizationId}::uuid FOR UPDATE
    `;
    return fn(tx);
  });
}
