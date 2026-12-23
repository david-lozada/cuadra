'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Languages, LogOut, MoreHorizontal } from 'lucide-react';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/i18n';
import { usePosNavLock } from '@/lib/sync/hooks/use-pos-nav-lock';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { FloatingPortal, useAnchoredMenuStyle } from '@/components/ui/floating-portal';
import { FLOATING_LAYER_CLASS } from '@/lib/overlay';

export function SidebarUserFooter() {
  const { user, logout, effectiveRoleSlug, systemRoleSlug } = useAuth();
  const { t, locale, setLocale } = useI18n();
  const router = useRouter();
  const { lockNav } = usePosNavLock();
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const menuStyle = useAnchoredMenuStyle(anchorRef, open, {
    align: 'end',
    side: 'top',
    matchWidth: false,
    gap: 8,
  });

  const initials = `${user?.firstName?.charAt(0) ?? ''}${user?.lastName?.charAt(0) ?? ''}`.toUpperCase();
  const roleSlug = effectiveRoleSlug || systemRoleSlug || user?.role?.slug || 'employee';
  const roleLabel = t(`shell.role.${roleSlug}`);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    router.push('/login');
  };

  return (
    <div ref={anchorRef} className="relative mt-auto flex items-center gap-2 border-t border-[#222a33] pt-2.5">
      <div className="grid h-[30px] w-[30px] place-items-center rounded-full bg-elevated text-[11px] font-bold">
        {initials || 'U'}
      </div>
      <div className="min-w-0">
        <div className="truncate text-[12.5px] font-semibold">
          {user?.firstName} {user?.lastName}
        </div>
        <div className="truncate text-[10.5px] text-muted-foreground">{roleLabel}</div>
      </div>
      <button
        type="button"
        className="ml-auto text-[#7d8b99]"
        aria-label={t('shell.userMenu')}
        onClick={() => setOpen((value) => !value)}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <FloatingPortal>
        <div
          style={menuStyle}
          className={`${FLOATING_LAYER_CLASS} w-44 rounded-lg border border-border bg-card p-1 shadow-lg`}
        >
          <button
            type="button"
            onClick={() => setLocale(locale === 'es' ? 'en' : 'es')}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-elevated"
          >
            <Languages className="h-4 w-4 text-primary" />
            {locale === 'es' ? 'English' : 'Español'}
          </button>
          {lockNav ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="flex w-full cursor-not-allowed items-center gap-2 rounded-md px-2 py-1.5 text-sm text-destructive opacity-50">
                  <LogOut className="h-4 w-4" />
                  {t('nav.logout')}
                </span>
              </TooltipTrigger>
              <TooltipContent>{t('sync.posNavLocked')}</TooltipContent>
            </Tooltip>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-destructive hover:bg-elevated"
            >
              <LogOut className="h-4 w-4" />
              {t('nav.logout')}
            </button>
          )}
        </div>
        </FloatingPortal>
      )}
    </div>
  );
}
