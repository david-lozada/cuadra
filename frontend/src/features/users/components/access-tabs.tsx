'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/i18n';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';

export function AccessTabs() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canSeeRoles = hasMinLevel(effectiveRoleSlug, 100);
  const usersActive = pathname.startsWith('/users');
  const rolesActive = pathname.startsWith('/roles');

  return (
    <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
      <Link
        href="/users"
        className={`rounded-md px-3 py-1 text-xs font-medium ${
          usersActive ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground'
        }`}
      >
        {t('users.title')}
      </Link>
      {canSeeRoles && (
        <Link
          href="/roles"
          className={`rounded-md px-3 py-1 text-xs font-medium ${
            rolesActive ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground'
          }`}
        >
          {t('roles.title')}
        </Link>
      )}
    </div>
  );
}
