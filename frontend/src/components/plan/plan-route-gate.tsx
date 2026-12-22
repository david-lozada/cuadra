'use client';

import type { ReactNode } from 'react';
import { useAuth } from '@/providers/auth-provider';
import { hasPlanLevel } from '@/lib/plan/plan-level';
import { planGateForPath } from '@/lib/plan/plan-routes';
import { PlanUpgradeScreen } from '@/components/plan/plan-upgrade-screen';
import { useI18n } from '@/i18n';

export function PlanRouteGate({
  pathname,
  children,
}: {
  pathname: string;
  children: ReactNode;
}) {
  const { currentOrg, systemRoleSlug } = useAuth();
  const { t } = useI18n();
  const gate = planGateForPath(pathname);

  if (
    gate &&
    !hasPlanLevel(currentOrg?.plan?.name, gate.requiredPlan, { systemRoleSlug })
  ) {
    return (
      <PlanUpgradeScreen
        requiredPlan={gate.requiredPlan}
        moduleTitle={t(gate.titleKey)}
      />
    );
  }

  return <>{children}</>;
}
