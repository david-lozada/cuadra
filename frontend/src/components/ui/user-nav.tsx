'use client';

import { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/i18n';
import { useRouter } from 'next/navigation';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { FloatingPortal, useAnchoredMenuStyle } from '@/components/ui/floating-portal';
import { Languages, LogOut } from 'lucide-react';
import { FLOATING_LAYER_CLASS } from '@/lib/overlay';
import { usePosNavLock } from '@/lib/sync/hooks/use-pos-nav-lock';

export function UserNav() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const menuStyle = useAnchoredMenuStyle(ref, open, { align: 'end', matchWidth: false, gap: 8 });
  const { user, logout } = useAuth();
  const { t, locale, setLocale } = useI18n();
  const router = useRouter();
  const { lockNav } = usePosNavLock();
  const lockMessage = t('sync.posNavLocked');

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (ref.current?.contains(target) || contentRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    router.push('/login');
  };

  const userInitial = user?.firstName?.charAt(0)?.toUpperCase();

  return (
    <div ref={ref} className="relative">
      <Button
        variant="ghost"
        className="neo-raised relative h-9 w-9 rounded-full"
        onClick={() => setOpen(!open)}
      >
        <Avatar className="h-8 w-8">
          <AvatarFallback className="bg-primary text-primary-foreground text-xs">
            {userInitial}
          </AvatarFallback>
        </Avatar>
      </Button>
      <AnimatePresence>
        {open && (
          <FloatingPortal>
          <motion.div
            ref={contentRef}
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ type: 'spring', damping: 20, stiffness: 300 }}
            style={menuStyle}
            className={`${FLOATING_LAYER_CLASS} w-48 rounded-lg border border-border neo-raised bg-card p-1 text-foreground shadow-none`}
            data-slot="dropdown-menu-content"
          >
            <div className="px-2 py-1.5">
              <p className="text-sm font-medium">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <div className="my-1 h-px bg-border" />
            <button
              type="button"
              onClick={() => setLocale(locale === 'es' ? 'en' : 'es')}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-muted"
            >
              <Languages className="h-4 w-4 text-primary" />
              {locale === 'es' ? 'English' : 'Español'}
            </button>
            <div className="my-1 h-px bg-border" />
            {lockNav ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="flex w-full cursor-not-allowed items-center gap-2 rounded-xl px-2 py-1.5 text-sm text-destructive opacity-50">
                    <LogOut className="h-4 w-4" />
                    {t('nav.logout')}
                  </span>
                </TooltipTrigger>
                <TooltipContent>{lockMessage}</TooltipContent>
              </Tooltip>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-destructive transition-colors hover:bg-muted"
              >
                <LogOut className="h-4 w-4" />
                {t('nav.logout')}
              </button>
            )}
          </motion.div>
          </FloatingPortal>
        )}
      </AnimatePresence>
    </div>
  );
}
