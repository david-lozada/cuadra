'use client';

import ResetPasswordForm from '@/features/auth/components/reset-password-form';
import { useI18n } from '@/i18n';

export default function ResetPasswordPage() {
  const { t } = useI18n();
  return (
    <div className="relative flex h-full items-center justify-center overflow-hidden bg-background p-4">
      <div className="neo-raised w-full max-w-sm space-y-5 rounded-2xl p-6 text-foreground">
        <div className="text-lg font-heading font-bold text-primary">Cuadra</div>
        <div>
          <h1 className="font-heading text-xl font-bold">{t('auth.reset.title')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('auth.reset.subtitle')}</p>
        </div>
        <ResetPasswordForm />
      </div>
    </div>
  );
}
