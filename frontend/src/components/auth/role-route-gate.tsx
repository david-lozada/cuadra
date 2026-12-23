'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { findNavItemForPath, tenantNavigationConfig } from '@/config/navigation.config';
import { hasMinLevel } from '@/lib/auth/roles';
import { useAuth } from '@/providers/auth-provider';

const FALLBACK_PATH = '/dashboard';

export function RoleRouteGate({
  pathname,
  children,
}: {
  pathname: string;
  children: ReactNode;
}) {
  const { effectiveRoleSlug } = useAuth();
  const router = useRouter();
  const navItem = findNavItemForPath(pathname, tenantNavigationConfig);
  const allowed = !navItem || hasMinLevel(effectiveRoleSlug, navItem.minLevel);

  useEffect(() => {
    if (!allowed) {
      router.replace(FALLBACK_PATH);
    }
  }, [allowed, router]);

  if (!allowed) return null;

  return <>{children}</>;
}
