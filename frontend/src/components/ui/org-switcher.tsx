'use client';

import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/i18n';
import { usePosNavLock } from '@/lib/sync/hooks/use-pos-nav-lock';
import { isPlatformUser } from '@/lib/auth/post-login-path';
import { useIsImpersonating } from '@/lib/auth/use-is-impersonating';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select';

function OrgIdentity({
  name,
  subtitle,
}: {
  name: string;
  subtitle: string;
}) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <div className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-elevated text-[10px] font-bold text-primary">
        {initials}
      </div>
      <div className="min-w-0">
        <div className="truncate text-[12.5px] font-semibold leading-[1.15]">
          {name}
        </div>
        <div className="truncate text-[10.5px] text-muted-foreground">{subtitle}</div>
      </div>
    </div>
  );
}

export function OrgSwitcher() {
  const { organizations, currentOrg, selectOrg, user } = useAuth();
  const { t } = useI18n();
  const { lockNav } = usePosNavLock();
  const impersonating = useIsImpersonating();

  if (!currentOrg) return null;
  if (isPlatformUser(user) && !impersonating) return null;

  const subtitle = currentOrg.plan?.label ?? currentOrg.slug;
  const canSwitch = organizations.length > 1;

  if (!canSwitch) {
    return (
      <div
        className="flex h-auto w-full items-center rounded-[9px] border border-border bg-[#161b21] px-2 py-2 text-left"
        title={t('nav.org')}
      >
        <OrgIdentity name={currentOrg.name} subtitle={subtitle} />
      </div>
    );
  }

  return (
    <Select
      value={String(currentOrg.id)}
      onValueChange={(value) => selectOrg(value)}
      disabled={lockNav}
    >
      <SelectTrigger
        className="h-auto w-full rounded-[9px] border border-border bg-[#161b21] px-2 py-2 text-left shadow-none focus:ring-0 [&>svg]:text-muted-foreground"
        title={lockNav ? t('sync.posNavLocked') : t('nav.org')}
      >
        <OrgIdentity name={currentOrg.name} subtitle={subtitle} />
      </SelectTrigger>
      <SelectContent>
        {organizations.map((org) => (
          <SelectItem key={org.id} value={String(org.id)}>
            <div className="flex items-center gap-2">
              <span>{org.name}</span>
              <span className="text-xs text-muted-foreground">({org.slug})</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
