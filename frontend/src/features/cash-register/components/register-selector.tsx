'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useCashRegisters, useOpenRegister } from '@/features/cash-register/hooks/use-cash-register';
import { useI18n } from '@/i18n';
import { useOffline } from '@/lib/sync/hooks/use-offline';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel, ROLE_LEVEL } from '@/lib/auth/roles';

interface Props {
  open: boolean;
  onSuccess: () => void;
}

export default function RegisterSelector({ open, onSuccess }: Props) {
  const { items: cashRegisters } = useCashRegisters();
  const openRegister = useOpenRegister();
  const { t, tp } = useI18n();
  const { isOnline } = useOffline();
  const { effectiveRoleSlug } = useAuth();
  const canConfigureRegisters = hasMinLevel(effectiveRoleSlug, ROLE_LEVEL.manager);
  const [selectedRegisterId, setSelectedRegisterId] = useState('');
  const [initialCashBs, setInitialCashBs] = useState('');
  const [initialCashUsd, setInitialCashUsd] = useState('');

  const activeRegisters = cashRegisters.filter((c) => c.isActive);
  const selectedRegister = activeRegisters.find((c) => c.id === selectedRegisterId);
  const canOpen = !!selectedRegisterId && !selectedRegister?.occupied;

  const handleOpen = () => {
    if (!canOpen) return;
    openRegister.mutate(
      { cashRegisterId: selectedRegisterId, initialCash: Number(initialCashBs) || 0, initialCashUsd: Number(initialCashUsd) || 0 },
      { onSuccess },
    );
  };

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('registerSession.selectCaja')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('registerSession.selectCaja')}</Label>
            {activeRegisters.length === 0 ? (
              <div className="space-y-3 rounded-md border border-dashed p-4 text-sm">
                <p>{t('cashRegisters.empty')}</p>
                {canConfigureRegisters ? (
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/cash-registers">{t('registerSession.configureRegisters')}</Link>
                  </Button>
                ) : (
                  <p className="text-muted-foreground">{t('registerSession.askManagerConfigure')}</p>
                )}
              </div>
            ) : (
              <div className="grid gap-2">
                {activeRegisters.map((cr) => (
                  <Button
                    key={cr.id}
                    variant={selectedRegisterId === cr.id ? 'default' : 'outline'}
                    className="justify-start"
                    disabled={Boolean(cr.occupied)}
                    onClick={() => setSelectedRegisterId(cr.id)}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span>
                        {cr.name} ({cr.code})
                      </span>
                      {cr.occupied && (
                        <span className="flex items-center gap-2">
                          <Badge variant="warning">{t('registerSession.occupied')}</Badge>
                          {cr.occupiedBy?.name ? (
                            <span className="text-xs text-muted-foreground">
                              {tp('registerSession.occupiedBy', { name: cr.occupiedBy.name })}
                            </span>
                          ) : null}
                        </span>
                      )}
                    </span>
                  </Button>
                ))}
              </div>
            )}
          </div>
          {activeRegisters.length > 0 && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="initial-cash-ves">{t('registerSession.initialCashBs')}</Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">Bs.</span>
                    <Input
                      id="initial-cash-ves"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="0.00"
                      className="pl-12 tabular-nums"
                      value={initialCashBs}
                      onChange={(e) => setInitialCashBs(e.target.value)}
                      autoFocus
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="initial-cash-usd">{t('registerSession.initialCashUsd')}</Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                    <Input
                      id="initial-cash-usd"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="0.00"
                      className="pl-8 tabular-nums"
                      value={initialCashUsd}
                      onChange={(e) => setInitialCashUsd(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <Button data-form-submit="" onClick={handleOpen} disabled={!canOpen || openRegister.isPending || !isOnline} className="w-full">
                {openRegister.isPending ? t('common.loading') : !isOnline ? t('sync.posNavLocked') : t('registerSession.abrir')}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
