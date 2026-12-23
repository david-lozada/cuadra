import type { Prisma, PrismaClient } from '@prisma/client';
import {
  CANONICAL_PLANS,
  PLAN_NAMES,
  RETIRED_PLAN_NAMES,
  type CanonicalPlanDefinition,
} from './plan-catalog';
import {
  SUBSCRIPTION_STATUS,
  trialExpiry,
} from '../../modules/subscriptions/constants';

type PlanWriter =
  | Pick<PrismaClient, 'plan' | 'organization'>
  | Prisma.TransactionClient;

function planData(plan: CanonicalPlanDefinition) {
  return {
    name: plan.name,
    label: plan.label,
    amount: plan.amount,
    annualAmount: plan.annualAmount,
    currency: 'usd',
    interval: 'monthly',
    features: JSON.stringify(plan.features),
    maxUsers: plan.maxUsers,
    maxCashRegisters: plan.maxCashRegisters,
    isActive: true,
    deletedAt: null,
  };
}

export async function upsertCanonicalPlans(prisma: PlanWriter) {
  const plans = [];

  for (const definition of CANONICAL_PLANS) {
    const canonical = await prisma.plan.findUnique({
      where: { name: definition.name },
    });
    const legacy = canonical
      ? null
      : await prisma.plan.findFirst({
          where: { name: { in: definition.legacyNames } },
        });
    const existing = canonical ?? legacy;

    const plan = existing
      ? await prisma.plan.update({
          where: { id: existing.id },
          data: planData(definition),
        })
      : await prisma.plan.create({ data: planData(definition) });

    plans.push(plan);
  }

  const basico = plans.find((plan) => plan.name === PLAN_NAMES.BASICO);
  if (!basico) {
    throw new Error('Básico plan missing after canonical upsert');
  }

  const leftoverLegacy = await prisma.plan.findMany({
    where: {
      name: { in: ['free', 'Free', 'starter', 'professional', 'enterprise'] },
    },
  });
  for (const legacy of leftoverLegacy) {
    await prisma.organization.updateMany({
      where: { planId: legacy.id },
      data: { planId: basico.id },
    });
    await prisma.plan.update({
      where: { id: legacy.id },
      data: { isActive: false },
    });
  }

  // Keep the Empresarial row for existing foreign keys, but hide it from
  // active plan queries and the customer-facing catalog.
  await prisma.plan.updateMany({
    where: { name: { in: [...RETIRED_PLAN_NAMES] } },
    data: { isActive: false },
  });

  return { plans, basico };
}

export async function startTrialForUnpaidBasicoOrgs(
  prisma: PlanWriter,
  basicoPlanId: string,
) {
  await prisma.organization.updateMany({
    where: {
      deletedAt: null,
      planId: basicoPlanId,
      subscriptionStatus: SUBSCRIPTION_STATUS.INACTIVE,
      subscriptionExpiresAt: null,
    },
    data: {
      subscriptionStatus: SUBSCRIPTION_STATUS.TRIALING,
      subscriptionExpiresAt: trialExpiry(),
      billingInterval: 'monthly',
    },
  });
}
