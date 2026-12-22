'use client';

import { ShieldCheck } from 'lucide-react';
import type { Role } from '@/features/roles/models/role.model';
import { roleDescription, roleDisplayName } from '@/features/users/lib/role-scope';
import { useI18n } from '@/i18n';

interface UserRoleCardsProps {
  roles: Role[];
  counts: Record<string, number>;
  selectedRoleId: string | null;
  onSelect: (roleId: string | null) => void;
}

export function UserRoleCards({ roles, counts, selectedRoleId, onSelect }: UserRoleCardsProps) {
  const { t, tp } = useI18n();

  if (roles.length === 0) return null;

  return (
    <div
      className="mb-3 grid gap-2.5"
      style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, 180px), 1fr))` }}
    >
      {roles.map((role) => {
        const count = counts[role.id] ?? 0;
        const selected = selectedRoleId === role.id;
        return (
          <button
            key={role.id}
            type="button"
            onClick={() => onSelect(selected ? null : role.id)}
            aria-pressed={selected}
            className={`min-w-0 rounded-[11px] border bg-card px-3 py-2.5 text-left transition-colors ${
              selected
                ? 'border-primary/55 bg-primary/10'
                : 'border-border hover:border-primary/35'
            }`}
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
              <b className="truncate text-[13px] font-semibold">{roleDisplayName(role, t)}</b>
              <span className="ml-auto shrink-0 text-[11px] tabular-nums text-muted-foreground">
                {tp('roles.level', { level: String(role.level) })}
              </span>
            </div>
            <div className="mt-1 truncate text-[11.5px] text-muted-foreground">
              {roleDescription(role, t)}
            </div>
            <div className="mt-2 flex items-center justify-between text-[11.5px]">
              <span className="font-mono text-[11.5px] text-muted-foreground">{role.slug}</span>
              <span className="text-foreground/80">
                <b className="tabular-nums">{count}</b>{' '}
                {count === 1 ? t('users.memberOne') : t('users.memberMany')}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
