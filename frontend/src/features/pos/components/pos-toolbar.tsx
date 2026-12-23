'use client';

import { Receipt, Undo2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import { useI18n } from '@/i18n';
import ActiveSessionBadge from '@/features/cash-register/components/active-session-badge';

interface PosToolbarProps {
  exchangeRate: number;
  onUndo: () => void;
  canUndo: boolean;
  onOpenHistory: () => void;
  onOpenRegister: () => void;
  onCloseRegister: () => void;
  activeSession: boolean;
  canCloseRegister: boolean;
}

export function PosToolbar({ exchangeRate, onUndo, canUndo, onOpenHistory, onOpenRegister, onCloseRegister, activeSession, canCloseRegister }: PosToolbarProps) {
  const { t, tp } = useI18n();

  return (
    <TooltipProvider>
      <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" onClick={onUndo} disabled={!canUndo} aria-label={t('pos.toolbar.undo')}>
                <Undo2 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{t('pos.toolbar.undo')}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" onClick={onOpenHistory} aria-label={t('pos.sales.title')}>
                <Receipt className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{t('pos.sales.title')}</TooltipContent>
          </Tooltip>
        </div>
        <div className="flex items-center gap-2">
          {activeSession ? (
            <>
              <ActiveSessionBadge />
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className={canCloseRegister ? undefined : 'cursor-not-allowed'}>
                    <Button variant="ghost" size="icon-sm" onClick={onCloseRegister} disabled={!canCloseRegister} aria-label={t('registerSession.cerrar')}>
                      <XCircle className="h-4 w-4" />
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom">{canCloseRegister ? t('registerSession.cerrar') : t('sync.posNavLocked')}</TooltipContent>
              </Tooltip>
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={onOpenRegister}>
              {t('registerSession.openCaja')}
            </Button>
          )}
          {exchangeRate > 0 && (
            <span className="hidden text-xs tabular-nums text-[#93a1ae] sm:inline">
              {tp('pos.cart.rate', { rate: exchangeRate.toFixed(2) })}
            </span>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
