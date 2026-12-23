'use client';

import { useMemo, useState } from 'react';
import { sileo } from 'sileo';
import { Wallet } from 'lucide-react';
import { useI18n } from '@/i18n';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SegmentedTabs } from '@/features/reference-crud/components/segmented-tabs';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { useCasheaReceivables, useSettleCasheaReceivable } from '../hooks/use-cashea-receivables';
import type { CasheaReceivable, CasheaStatusFilter } from '../models/cashea-receivable.model';

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function firstOfMonthIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

export function CasheaReceivablesPanel() {
  const { t } = useI18n();
  const [status, setStatus] = useState<CasheaStatusFilter>('pending');
  const [from, setFrom] = useState(firstOfMonthIso);
  const [to, setTo] = useState(todayIso);
  const query = useCasheaReceivables(status, from, to);
  const settle = useSettleCasheaReceivable();
  const [settleForm, setSettleForm] = useState({
    selected: null as CasheaReceivable | null,
    netAmount: '',
    commission: '',
    notes: '',
    error: '',
  });
  const { selected, netAmount, commission, notes, error } = settleForm;

  const pendingTotal = useMemo(
    () =>
      (query.data ?? [])
        .filter((row) => row.status === 'pending')
        .reduce((sum, row) => sum + row.financedAmount, 0),
    [query.data],
  );

  const openSettle = (row: CasheaReceivable) => {
    setSettleForm({
      selected: row,
      netAmount: String(row.expectedNet ?? row.financedAmount),
      commission: '',
      notes: '',
      error: '',
    });
  };

  const handleSettle = () => {
    if (!selected) return;
    const parsedNet = Number(netAmount);
    const parsedCommission = commission.trim() ? Number(commission) : undefined;
    if (!Number.isFinite(parsedNet) || parsedNet < 0) {
      setSettleForm((prev) => ({ ...prev, error: t('casheaReceivables.error.invalidAmount') }));
      return;
    }
    if (parsedCommission != null && (!Number.isFinite(parsedCommission) || parsedCommission < 0)) {
      setSettleForm((prev) => ({ ...prev, error: t('casheaReceivables.error.invalidAmount') }));
      return;
    }
    settle.mutate(
      {
        id: selected.id,
        data: {
          settledNetAmount: parsedNet,
          commissionAmount: parsedCommission,
          notes: notes.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          setSettleForm({
            selected: null,
            netAmount: '',
            commission: '',
            notes: '',
            error: '',
          });
          sileo.success({ description: t('casheaReceivables.settled') });
        },
        onError: (err) => {
          setSettleForm((prev) => ({
            ...prev,
            error: userFacingApiError(err, t('casheaReceivables.error.settle')),
          }));
        },
      },
    );
  };

  if (query.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{t('casheaReceivables.error.load')}</AlertDescription>
      </Alert>
    );
  }

  const rows = query.data ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{t('casheaReceivables.subtitle')}</p>
          <p className="text-lg font-semibold tabular-nums">
            {t('casheaReceivables.pendingTotal')}: Bs. {pendingTotal.toFixed(2)}
          </p>
        </div>
        <SegmentedTabs
          value={status}
          onChange={setStatus}
          options={[
            { value: 'pending', label: t('casheaReceivables.filter.pending') },
            { value: 'settled', label: t('casheaReceivables.filter.settled') },
            { value: 'credit_note', label: t('casheaReceivables.filter.creditNote') },
            { value: 'all', label: t('casheaReceivables.filter.all') },
          ]}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="space-y-1">
          <Label className="text-xs">{t('casheaReceivables.field.from')}</Label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{t('casheaReceivables.field.to')}</Label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9" />
        </div>
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title={t('casheaReceivables.empty')}
          description={t('casheaReceivables.emptyHint')}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border/60">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">{t('casheaReceivables.field.orderCode')}</th>
                <th className="px-3 py-2 font-medium">{t('casheaReceivables.field.sale')}</th>
                <th className="px-3 py-2 font-medium">{t('casheaReceivables.field.amount')}</th>
                <th className="px-3 py-2 font-medium">{t('casheaReceivables.field.level')}</th>
                <th className="px-3 py-2 font-medium">{t('casheaReceivables.field.status')}</th>
                <th className="px-3 py-2 font-medium">{t('casheaReceivables.field.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-border/50">
                  <td className="px-3 py-2 font-medium">{row.orderCode}</td>
                  <td className="px-3 py-2">{row.saleCode ?? '—'}</td>
                  <td className="px-3 py-2 tabular-nums">
                    {row.currency === 'USD' ? '$' : 'Bs.'} {row.financedAmount.toFixed(2)}
                  </td>
                  <td className="px-3 py-2">{row.casheaLevel ?? '—'}</td>
                  <td className="px-3 py-2">
                    <Badge variant={row.status === 'pending' ? 'warning' : row.status === 'settled' ? 'default' : 'secondary'}>
                      {t(`casheaReceivables.status.${row.status === 'credit_note' ? 'creditNote' : row.status}`)}
                    </Badge>
                  </td>
                  <td className="px-3 py-2">
                    {row.status === 'pending' ? (
                      <Button size="sm" variant="outline" onClick={() => openSettle(row)}>
                        {t('casheaReceivables.settle')}
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {row.settledNetAmount != null
                          ? `${t('casheaReceivables.field.net')}: ${row.settledNetAmount.toFixed(2)}`
                          : '—'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSettleForm((prev) => ({ ...prev, selected: null })); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('casheaReceivables.settleTitle')}</DialogTitle>
            <DialogDescription>
              {selected ? `${selected.orderCode} · ${selected.financedAmount.toFixed(2)} ${selected.currency}` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t('casheaReceivables.field.net')}</Label>
              <Input type="number" min="0" step="0.01" value={netAmount} onChange={(e) => setSettleForm((prev) => ({ ...prev, netAmount: e.target.value }))} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label>{t('casheaReceivables.field.commission')}</Label>
              <Input type="number" min="0" step="0.01" value={commission} onChange={(e) => setSettleForm((prev) => ({ ...prev, commission: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('casheaReceivables.field.notes')}</Label>
              <Input value={notes} onChange={(e) => setSettleForm((prev) => ({ ...prev, notes: e.target.value }))} />
            </div>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Button className="w-full" onClick={handleSettle} disabled={settle.isPending}>
              {t('casheaReceivables.settle')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
