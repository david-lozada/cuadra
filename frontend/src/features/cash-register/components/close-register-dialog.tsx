'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useMyActiveSession, useCloseRegister } from '@/features/cash-register/hooks/use-cash-register';
import { useI18n } from '@/i18n';
import { useOffline } from '@/lib/sync/hooks/use-offline';
import SettlementView from './settlement-view';
import type { CasheaSummary, RegisterSession, RegisterSettlement } from '../models/cash-register.model';

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function parseCountedAmount(value: string): number | null {
  if (value.trim() === '') return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return amount;
}

export default function CloseRegisterDialog(props: Props) {
  return <CloseRegisterForm key={props.open ? 'open' : 'closed'} {...props} />;
}

function CloseRegisterForm({ open, onClose, onSuccess }: Props) {
  const { data: session } = useMyActiveSession();
  const closeRegister = useCloseRegister();
  const { t, tp } = useI18n();
  const { isOnline } = useOffline();
  const [countedCash, setCountedCash] = useState('');
  const [countedCashUsd, setCountedCashUsd] = useState('');
  const [notes, setNotes] = useState('');
  const [settlement, setSettlement] = useState<RegisterSettlement | null>(null);
  const [casheaSummary, setCasheaSummary] = useState<CasheaSummary | null>(null);
  const [closedSession, setClosedSession] = useState<RegisterSession | null>(null);

  const countedCashAmount = parseCountedAmount(countedCash);
  const countedCashUsdAmount = parseCountedAmount(countedCashUsd);
  const canSubmit = countedCashAmount != null && countedCashUsdAmount != null;

  const handleClose = () => {
    if (!session?.id || countedCashAmount == null || countedCashUsdAmount == null) return;
    const sessionAtClose = session;
    closeRegister.mutate(
      {
        sessionId: session.id,
        countedCash: countedCashAmount,
        countedCashUsd: countedCashUsdAmount,
        notes: notes || undefined,
      },
      {
        onSuccess: (result) => {
          setClosedSession({
            ...sessionAtClose,
            ...result.session,
            cashRegister: result.session?.cashRegister ?? sessionAtClose.cashRegister,
          });
          setSettlement(result.settlement);
          setCasheaSummary(result.casheaSummary ?? null);
        },
      },
    );
  };

  if (settlement) {
    return (
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent>
          <SettlementView settlement={settlement} session={closedSession ?? session ?? null} casheaSummary={casheaSummary} />
          <Button onClick={onSuccess} className="w-full mt-2">{t('common.close')}</Button>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('registerSession.cerrar')}</DialogTitle>
          {session?.cashRegister && (
            <DialogDescription>
              {tp('registerSession.aperturaActiva', { name: session.cashRegister.name })} — {t('registerSession.openedAt')}: {new Date(session.openedAt).toLocaleString()}
            </DialogDescription>
          )}
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="counted-cash-ves">{t('registerSession.countedCashBs')}</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">Bs.</span>
                <Input
                  id="counted-cash-ves"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  className="pl-12 tabular-nums"
                  value={countedCash}
                  onChange={(e) => setCountedCash(e.target.value)}
                  autoFocus
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="counted-cash-usd">{t('registerSession.countedCashUsd')}</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                <Input
                  id="counted-cash-usd"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  className="pl-8 tabular-nums"
                  value={countedCashUsd}
                  onChange={(e) => setCountedCashUsd(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="close-register-notes">{t('registerSession.notes')}</Label>
            <Input id="close-register-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <Button data-form-submit="" onClick={handleClose} disabled={!canSubmit || closeRegister.isPending || !isOnline} className="w-full">
            {t('registerSession.cerrar')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
