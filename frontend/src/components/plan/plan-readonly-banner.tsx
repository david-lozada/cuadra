'use client';

import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useI18n } from '@/i18n';

export function PlanReadonlyBanner({ messageKey }: { messageKey: string }) {
  const { t } = useI18n();

  return (
    <Alert>
      <AlertDescription className="flex flex-col gap-2 leading-relaxed sm:flex-row sm:items-center sm:justify-between">
        <span>{t(messageKey)}</span>
        <Link href="/billing" className="font-medium text-primary underline-offset-4 hover:underline">
          {t('plan.upgradeScreen.cta')}
        </Link>
      </AlertDescription>
    </Alert>
  );
}
