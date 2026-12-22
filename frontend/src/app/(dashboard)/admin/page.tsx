'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/providers/auth-provider';
import { platformHomePath } from '@/lib/auth/post-login-path';
import { useI18n } from '@/i18n';

export default function AdminHomeRoute() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const { t } = useI18n();

  useEffect(() => {
    if (isLoading) return;
    const home = platformHomePath(user);
    if (home !== '/admin') {
      router.replace(home);
    }
  }, [isLoading, router, user]);

  return (
    <div className="mx-auto max-w-4xl space-y-2">
      <p className="text-sm text-muted-foreground">{t('admin.home.supportHint')}</p>
    </div>
  );
}
