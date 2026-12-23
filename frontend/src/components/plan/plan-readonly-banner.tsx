'use client';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { PlanBillingCta } from '@/components/plan/plan-billing-cta';
import { useI18n } from '@/i18n';

export function PlanReadonlyBanner({ messageKey }: { messageKey: string }) {
  const { t } = useI18n();

  return (
    <Alert>
      <AlertDescription className="flex flex-col gap-2 leading-relaxed sm:flex-row sm:items-center sm:justify-between">
        <span>{t(messageKey)}</span>
        <PlanBillingCta linkClassName="font-medium text-primary underline-offset-4 hover:underline" />
      </AlertDescription>
    </Alert>
  );
}
