import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';

type LimitClient = PrismaService | Prisma.TransactionClient;

export async function countActiveCashRegisters(
  prisma: LimitClient,
  organizationId: string,
): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ count: bigint | number }>>`
    SELECT COUNT(*)::int AS count
    FROM cajas
    WHERE organization_id = ${organizationId}::uuid
      AND is_active = true
      AND deleted_at IS NULL
  `;
  return Number(rows[0]?.count ?? 0);
}

export async function assertCanAddCashRegister(
  prisma: LimitClient,
  organizationId: string,
): Promise<void> {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    include: { plan: true },
  });
  const limit = org?.plan?.maxCashRegisters;
  if (limit == null) return;

  const active = await countActiveCashRegisters(prisma, organizationId);
  if (active >= limit) {
    throw new ForbiddenException('PLAN.MAX_CASH_REGISTERS_REACHED');
  }
}

export async function withOrgCashRegisterLock<T>(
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
