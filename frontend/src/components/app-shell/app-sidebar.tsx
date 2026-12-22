'use client';

import { usePathname } from 'next/navigation';
import { useI18n } from '@/i18n';
import { OrgSwitcher } from '@/components/ui/org-switcher';
import { CompanySwitcher } from '@/components/ui/company-switcher';
import { ServerLockLink } from '@/components/server-lock-link';
import { usePosNavLock } from '@/lib/sync/hooks/use-pos-nav-lock';
import type { NavGroup } from '@/config/navigation.config';
import { SidebarUserFooter } from './sidebar-user-footer';

interface AppSidebarProps {
  groups: NavGroup[];
  badges?: Partial<Record<string, number>>;
  shell?: 'platform' | 'tenant';
}

export function AppSidebar({ groups, badges = {}, shell = 'tenant' }: AppSidebarProps) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { lockNav } = usePosNavLock();
  const lockMessage = t('sync.posNavLocked');

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-1.5 pb-3.5 pt-0.5">
        <div className="grid h-7 w-7 place-items-center rounded-lg bg-primary font-heading text-[15px] font-extrabold text-[#0b1f1c]">
          C
        </div>
        <div className="font-heading text-base font-bold tracking-[-0.2px]">{t('shell.brand')}</div>
      </div>

      {shell === 'tenant' && (
        <div className="mb-2">
          <OrgSwitcher />
          <CompanySwitcher />
        </div>
      )}

      <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto" aria-label={t('shell.navAria')}>
        {groups.map((group) => (
          <div key={group.key}>
            {group.label && (
              <div className="px-2.5 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.9px] text-[#6b7886]">
                {t(group.label)}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActivePath(pathname, item.path, groups);
              const count = badges[item.key] ?? 0;
              return (
                <ServerLockLink
                  key={item.path}
                  href={item.path}
                  locked={lockNav}
                  lockMessage={lockMessage}
                  className={`relative flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium ${
                    active
                      ? 'bg-[rgba(94,234,212,0.1)] font-semibold text-primary before:absolute before:-left-3 before:top-2 before:bottom-2 before:w-[3px] before:rounded-r-[3px] before:bg-primary'
                      : 'text-[#a9b6c2] hover:text-foreground'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-primary' : 'text-[#7d8b99]'}`} />
                  <span className="truncate">{t(item.label)}</span>
                  {count > 0 && (
                    <span className="ml-auto rounded-full bg-[rgba(252,165,165,0.14)] px-1.5 py-px text-[10.5px] font-semibold text-[#fca5a5]">
                      {count}
                    </span>
                  )}
                </ServerLockLink>
              );
            })}
          </div>
        ))}
      </nav>

      <SidebarUserFooter />
    </div>
  );
}

function isActivePath(pathname: string, path: string, groups: NavGroup[]): boolean {
  let best = '';
  for (const group of groups) {
    for (const item of group.items) {
      const candidate = item.path;
      if (pathname !== candidate && !pathname.startsWith(`${candidate}/`)) continue;
      if (candidate.length > best.length) best = candidate;
    }
  }
  return best === path;
}
