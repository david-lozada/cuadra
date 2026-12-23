'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { hasMinLevel, ROLE_LEVEL } from '@/lib/auth/roles';
import { useAuth } from '@/providers/auth-provider';

interface PlanBillingCtaProps {
  variant?: 'default' | 'outline';
  size?: 'default' | 'sm';
  linkClassName?: string;
}

export function PlanBillingCta({
  variant = 'default',
  size,
  linkClassName,
}: PlanBillingCtaProps) {
  const { t } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canManageBilling = hasMinLevel(effectiveRoleSlug, ROLE_LEVEL.executive);

  if (!canManageBilling) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('plan.upgradeScreen.contactExecutive')}
      </p>
    );
  }

  if (linkClassName) {
    return (
      <Link href="/billing" className={linkClassName}>
        {t('plan.upgradeScreen.cta')}
      </Link>
    );
  }

  return (
    <Button asChild variant={variant} size={size}>
      <Link href="/billing">{t('plan.upgradeScreen.cta')}</Link>
    </Button>
  );
}
