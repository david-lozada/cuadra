'use client';

import Link from 'next/link';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useI18n } from '@/i18n';
import { planDisplayName } from '@/lib/plan/plan-routes';
import type { PlanTier } from '@/lib/plan/plan-level';

interface PlanUpgradeScreenProps {
  requiredPlan: PlanTier;
  moduleTitle?: string;
}

export function PlanUpgradeScreen({ requiredPlan, moduleTitle }: PlanUpgradeScreenProps) {
  const { t, tp } = useI18n();
  const planName = planDisplayName(requiredPlan);

  return (
    <div className="flex min-h-[420px] items-center justify-center p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-muted">
            <Lock className="h-5 w-5 text-muted-foreground" />
          </div>
          <CardTitle>{t('plan.upgradeScreen.title')}</CardTitle>
          <CardDescription className="leading-relaxed">
            {moduleTitle
              ? tp('plan.upgradeScreen.descriptionNamed', { module: moduleTitle, plan: planName })
              : tp('plan.upgradeScreen.description', { plan: planName })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/billing">{t('plan.upgradeScreen.cta')}</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
