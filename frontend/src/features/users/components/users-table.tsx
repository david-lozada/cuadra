'use client';

import { KeyRound, MoreHorizontal, Pencil, Trash2, Users } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { TableActionTooltip } from '@/components/ui/table-action-tooltip';
import type { User } from '@/features/users/models/user.model';
import { formatLastAccess, roleLevel, userFullName, userInitials } from '@/features/users/lib/user-display';
import { roleDisplayName } from '@/features/users/lib/role-scope';
import { canManageOrgMember } from '@/lib/auth/roles';
import { useI18n } from '@/i18n';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';

interface UsersTableProps {
  users: User[];
  loading: boolean;
  selectedId: string | null;
  canEdit: boolean;
  canDelete: boolean;
  canPermanentDelete?: boolean;
  currentUserId?: string | null;
  actorRoleSlug?: string;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onSelect: (user: User) => void;
  onEdit: (user: User) => void;
  onResetPassword: (user: User) => void;
  onRemove: (user: User) => void;
  onPermanentDelete?: (user: User) => void;
}

export function UsersTable({
  users,
  loading,
  selectedId,
  canEdit,
  canDelete,
  canPermanentDelete = false,
  currentUserId,
  actorRoleSlug,
  page,
  pageSize,
  total,
  onPageChange,
  onSelect,
  onEdit,
  onResetPassword,
  onRemove,
  onPermanentDelete,
}: UsersTableProps) {
  const { t, tp, locale } = useI18n();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  if (loading) {
    return (
      <div className="space-y-2 rounded-xl border border-border bg-card p-4" aria-busy="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card">
        <EmptyState icon={Users} title={t('users.empty')} description={t('users.emptyHint')} />
      </div>
    );
  }

  return (
    <TableKeyboardRoot
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
      data-testid="users-table"
      onPagePrev={() => onPageChange(page - 1)}
      onPageNext={() => onPageChange(page + 1)}
      canPagePrev={page > 1}
      canPageNext={page < totalPages}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse" aria-label={t('users.tableLabel')}>
          <thead>
            <tr className="bg-muted/40 text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
              <th className="px-2.5 py-2.5">{t('users.field.user')}</th>
              <th className="px-2.5 py-2.5">{t('users.field.email')}</th>
              <th className="px-2.5 py-2.5">{t('users.field.role')}</th>
              <th className="px-2.5 py-2.5">{t('users.assignedCompanies')}</th>
              <th className="px-2.5 py-2.5">{t('users.field.status')}</th>
              <th className="px-2.5 py-2.5">{t('users.field.lastAccess')}</th>
              <th className="w-32 px-2.5 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const selected = selectedId === user.id;
              const level = roleLevel(user.role);
              const canManageRow = canManageOrgMember(actorRoleSlug, user.role?.slug);
              const isSelf = user.id === currentUserId;
              return (
                <tr
                  key={user.id}
                  tabIndex={0}
                  onClick={() => onSelect(user)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect(user);
                    }
                  }}
                  className={`cursor-pointer border-b border-border/70 last:border-b-0 ${
                    selected ? 'bg-primary/[0.07] shadow-[inset_3px_0_0_var(--primary)]' : 'hover:bg-muted/30'
                  }`}
                >
                  <td className="h-[46px] px-2.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border border-border bg-muted text-[10.5px] font-bold ${
                          selected ? 'text-primary' : 'text-foreground/80'
                        }`}
                      >
                        {userInitials(user)}
                      </div>
                      <div className="min-w-0">
                        <div className={`truncate text-[12.5px] font-semibold ${user.isActive ? '' : 'text-muted-foreground'}`}>
                          {userFullName(user)}
                        </div>
                        <div className="truncate font-mono text-[10.5px] text-muted-foreground">@{user.userName}</div>
                      </div>
                    </div>
                  </td>
                  <td className="h-[46px] px-2.5 text-[12.5px] text-muted-foreground">
                    {user.email || <span className="text-muted-foreground/60">—</span>}
                  </td>
                  <td className="h-[46px] px-2.5">
                    <span className="inline-flex h-[21px] items-center gap-1.5 rounded-md border border-border bg-muted px-2 text-[11.5px] font-medium">
                      <ShieldMini />
                      {roleDisplayName(user.role, t)}
                      {level != null && (
                        <span className="text-[10.5px] tabular-nums text-muted-foreground">N{level}</span>
                      )}
                    </span>
                  </td>
                  <td className="h-[46px] px-2.5">
                    <div className="flex max-w-[220px] flex-wrap gap-1">
                      {(user.companies ?? []).length === 0 ? (
                        <span className="text-[12px] text-muted-foreground/60">—</span>
                      ) : (
                        (user.companies ?? []).map((company) => (
                          <span
                            key={company.id}
                            className="inline-flex h-[21px] items-center rounded-full border border-border bg-muted px-2 text-[11px] font-medium"
                          >
                            {company.name}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="h-[46px] px-2.5">
                    <span className={`inline-flex items-center gap-1.5 text-[12.5px] ${user.isActive ? 'text-foreground/80' : 'text-muted-foreground'}`}>
                      <span className={`h-[7px] w-[7px] rounded-full ${user.isActive ? 'bg-primary' : 'bg-muted-foreground/50'}`} />
                      {user.isActive ? t('users.status.active') : t('users.status.inactive')}
                    </span>
                  </td>
                  <td className="h-[46px] px-2.5 text-[12.5px] tabular-nums text-muted-foreground">
                    {formatLastAccess(user.lastLogin, locale, {
                      today: t('users.today'),
                      yesterday: t('users.yesterday'),
                    })}
                  </td>
                  <td className="h-[46px] w-32 px-2.5">
                    <div className="flex justify-end gap-1 text-muted-foreground">
                      {canEdit && canManageRow && (
                        <TableActionTooltip label={t('common.edit')}>
                          <button
                            type="button"
                            className="grid h-[26px] w-[26px] place-items-center rounded-md hover:bg-muted hover:text-foreground"
                            aria-label={t('common.edit')}
                            onClick={(e) => {
                              e.stopPropagation();
                              onEdit(user);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </TableActionTooltip>
                      )}
                      {canEdit && canManageRow && (
                        <TableActionTooltip label={t('users.resetPassword')}>
                          <button
                            type="button"
                            className="grid h-[26px] w-[26px] place-items-center rounded-md hover:bg-muted hover:text-foreground"
                            aria-label={t('users.resetPassword')}
                            onClick={(e) => {
                              e.stopPropagation();
                              onResetPassword(user);
                            }}
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                          </button>
                        </TableActionTooltip>
                      )}
                      {canDelete && canManageRow && !isSelf && (
                        <TableActionTooltip label={t('users.delete')}>
                          <button
                            type="button"
                            className="grid h-[26px] w-[26px] place-items-center rounded-md hover:bg-muted hover:text-foreground"
                            aria-label={t('users.delete')}
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemove(user);
                            }}
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </button>
                        </TableActionTooltip>
                      )}
                      {canPermanentDelete && user.id !== currentUserId && onPermanentDelete && (
                        <TableActionTooltip label={t('users.permanentDelete')}>
                          <button
                            type="button"
                            className="grid h-[26px] w-[26px] place-items-center rounded-md hover:bg-muted hover:text-destructive"
                            aria-label={t('users.permanentDelete')}
                            onClick={(e) => {
                              e.stopPropagation();
                              onPermanentDelete(user);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </TableActionTooltip>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-border px-3.5 py-2.5 text-xs text-muted-foreground">
        <span>{tp('users.showing', { shown: String(users.length), total: String(total) })}</span>
        <div className="flex gap-1">
          <button
            type="button"
            className="grid h-[26px] min-w-[26px] place-items-center rounded-md border border-border text-muted-foreground disabled:opacity-40"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label={t('common.previous')}
          >
            ‹
          </button>
          <span className="grid h-[26px] min-w-[26px] place-items-center rounded-md border border-border bg-muted text-foreground">
            {page}
          </span>
          <button
            type="button"
            className="grid h-[26px] min-w-[26px] place-items-center rounded-md border border-border text-muted-foreground disabled:opacity-40"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label={t('common.next')}
          >
            ›
          </button>
        </div>
      </div>
    </TableKeyboardRoot>
  );
}

function ShieldMini() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}
