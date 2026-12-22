'use client';

import Link from 'next/link';
import { Bell, Search, ShoppingCart, Wifi, WifiOff } from 'lucide-react';
import { useI18n } from '@/i18n';
import { usePosNavLock } from '@/lib/sync/hooks/use-pos-nav-lock';
import { useSyncStatus } from '@/lib/sync/hooks/use-sync-status';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { BcvRatePill } from './bcv-rate-pill';
import { CommandSearchTrigger } from './command-palette';

interface AppHeaderProps {
  pageTitle: string;
  canOpenPos: boolean;
  onOpenSearch: () => void;
  stockAlertCount?: number;
  shell?: 'platform' | 'tenant';
}

export function AppHeader({
  pageTitle,
  canOpenPos,
  onOpenSearch,
  stockAlertCount = 0,
  shell = 'tenant',
}: AppHeaderProps) {
  const { t } = useI18n();
  const { lockNav } = usePosNavLock();
  const { isOnline, pendingCount, syncStatus } = useSyncStatus();
  const lockMessage = t('sync.posNavLocked');

  const syncLabel = !isOnline
    ? t('sync.offline')
    : syncStatus === 'syncing'
      ? t('shell.syncing')
      : pendingCount > 0
        ? t('shell.pendingSync')
        : t('shell.online');

  return (
    <header
      data-app-header
      className="flex h-[54px] shrink-0 items-center gap-3 border-b border-[#222a33] bg-background px-4 print:hidden md:px-[22px]"
    >
      <div className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-muted-foreground">
        <span>{t('shell.home')}</span>
        <span>/</span>
        <h1 className="truncate font-semibold text-foreground">{pageTitle}</h1>
      </div>

      <CommandSearchTrigger onClick={onOpenSearch} />

      <button
        type="button"
        onClick={onOpenSearch}
        className="ml-auto grid h-8 w-8 place-items-center rounded-lg border border-border bg-card text-muted-foreground md:hidden"
        aria-label={t('shell.searchTitle')}
      >
        <Search className="h-4 w-4" />
      </button>

      {shell === 'tenant' && <BcvRatePill />}

      {shell === 'tenant' && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              className={`grid h-8 w-8 place-items-center rounded-lg border border-border bg-card ${
                isOnline ? 'text-primary' : 'text-destructive'
              }`}
              aria-label={syncLabel}
            >
              {isOnline ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            </span>
          </TooltipTrigger>
          <TooltipContent>{syncLabel}</TooltipContent>
        </Tooltip>
      )}

      {stockAlertCount > 0 && (
        <Link
          href="/stocks"
          className="relative grid h-8 w-8 place-items-center rounded-lg border border-border bg-card text-muted-foreground"
          aria-label={t('shell.stockAlerts')}
        >
          <Bell className="h-4 w-4" />
          <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full border-2 border-background bg-[#fca5a5]" />
        </Link>
      )}

      {canOpenPos &&
        (lockNav ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex h-8 cursor-not-allowed items-center gap-1.5 rounded-lg border border-primary bg-primary px-3 text-[12.5px] font-semibold text-primary-foreground opacity-50">
                <ShoppingCart className="h-[15px] w-[15px]" />
                <span className="hidden sm:inline">{t('shell.openPos')}</span>
              </span>
            </TooltipTrigger>
            <TooltipContent>{lockMessage}</TooltipContent>
          </Tooltip>
        ) : (
          <Link
            href="/pos"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-primary bg-primary px-3 text-[12.5px] font-semibold text-[#0b1f1c] hover:brightness-105"
          >
            <ShoppingCart className="h-[15px] w-[15px]" />
            <span className="hidden sm:inline">{t('shell.openPos')}</span>
          </Link>
        ))}
    </header>
  );
}
