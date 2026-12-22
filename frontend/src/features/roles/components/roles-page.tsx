'use client';

import { useMemo } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { AccessTabs } from '@/features/users/components/access-tabs';
import { useRoles } from '@/features/roles/hooks/use-roles';
import type { Role } from '@/features/roles/models/role.model';
import { useUsers } from '@/features/users/hooks/use-users';
import { countUsersByRole } from '@/features/users/lib/user-display';
import { roleDescription, roleDisplayName } from '@/features/users/lib/role-scope';
import { useI18n } from '@/i18n';

export default function RolesPage() {
  const { items: roles, loading, error } = useRoles();
  const { items: users, isLoading: usersLoading } = useUsers();
  const { t, tp } = useI18n();
  const counts = useMemo(() => countUsersByRole(users), [users]);
  const sorted = useMemo(() => [...roles].sort((a, b) => b.level - a.level), [roles]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-heading text-[21px] font-bold tracking-tight">{t('roles.title')}</p>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">{t('roles.subtitle')}</p>
        </div>
        <AccessTabs />
      </div>

      {error && (
        <Alert variant="destructive" className="mb-3">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="mb-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[92px] rounded-[11px]" />
          ))}
        </div>
      ) : (
        <div
          className="mb-3 grid gap-2.5"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))' }}
        >
          {sorted.map((role) => (
            <RoleSummaryCard key={role.id} role={role} count={counts[role.id] ?? 0} usersLoading={usersLoading} />
          ))}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-card" data-testid="roles-table">
        {loading ? (
          <div className="space-y-2 p-4" aria-busy="true">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <EmptyState icon={ShieldCheck} title={t('roles.empty')} description={t('roles.emptyHint')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" aria-label={t('roles.tableLabel')}>
              <thead>
                <tr className="bg-muted/40 text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-2.5 py-2.5">{t('roles.field.name')}</th>
                  <th className="px-2.5 py-2.5">{t('roles.field.slug')}</th>
                  <th className="px-2.5 py-2.5">{t('roles.field.level')}</th>
                  <th className="px-2.5 py-2.5">{t('roles.field.description')}</th>
                  <th className="px-2.5 py-2.5">{t('roles.field.members')}</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((role) => (
                  <tr key={role.id} className="border-b border-border/70 last:border-b-0">
                    <td className="h-[46px] px-2.5">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                        <span className="text-[12.5px] font-semibold">{roleDisplayName(role, t)}</span>
                      </div>
                    </td>
                    <td className="h-[46px] px-2.5 font-mono text-[11.5px] text-muted-foreground">{role.slug}</td>
                    <td className="h-[46px] px-2.5 text-[12.5px] tabular-nums">N{role.level}</td>
                    <td className="h-[46px] px-2.5 text-[12.5px] text-muted-foreground">{roleDescription(role, t)}</td>
                    <td className="h-[46px] px-2.5 text-[12.5px] tabular-nums">
                      {usersLoading ? '—' : counts[role.id] ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && sorted.length > 0 && (
          <div className="border-t border-border px-3.5 py-2.5 text-xs text-muted-foreground">
            {tp('roles.showing', { count: String(sorted.length) })}
          </div>
        )}
      </div>
    </div>
  );
}

function RoleSummaryCard({
  role,
  count,
  usersLoading,
}: {
  role: Role;
  count: number;
  usersLoading: boolean;
}) {
  const { t, tp } = useI18n();
  return (
    <div className="min-w-0 rounded-[11px] border border-border bg-card px-3 py-2.5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
        <b className="truncate text-[13px] font-semibold">{roleDisplayName(role, t)}</b>
        <span className="ml-auto shrink-0 text-[11px] tabular-nums text-muted-foreground">
          {tp('roles.level', { level: String(role.level) })}
        </span>
      </div>
      <div className="mt-1 truncate text-[11.5px] text-muted-foreground">{roleDescription(role, t)}</div>
      <div className="mt-2 flex items-center justify-between text-[11.5px]">
        <span className="font-mono text-[11.5px] text-muted-foreground">{role.slug}</span>
        <span className="text-foreground/80">
          <b className="tabular-nums">{usersLoading ? '—' : count}</b>{' '}
          {count === 1 ? t('users.memberOne') : t('users.memberMany')}
        </span>
      </div>
    </div>
  );
}
