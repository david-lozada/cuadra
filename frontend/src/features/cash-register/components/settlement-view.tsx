'use client';

import { useI18n } from '@/i18n';
import type { CasheaSummary } from '../models/cash-register.model';

interface SettlementViewProps {
  settlement: {
    expectedCash: number;
    countedCash: number;
    difference: number;
  };
  session: {
    initialCash: number;
    openedAt: string;
    closedAt?: string | null;
    cashRegister?: { name: string; code: string } | null;
  } | null;
  casheaSummary?: CasheaSummary | null;
}

export default function SettlementView({ settlement, session, casheaSummary }: SettlementViewProps) {
  const { t } = useI18n();
  const isSurplus = settlement.difference >= 0;
  const hasCashea = (casheaSummary?.count ?? 0) > 0;

  return (
    <div className="space-y-3">
      <div className="text-center border-b pb-3">
        <p className="text-sm text-muted-foreground">{t('registerSession.cerrar')}</p>
        {session?.cashRegister && (
          <p className="font-semibold">{session.cashRegister.name} ({session.cashRegister.code})</p>
        )}
      </div>
      <div className="space-y-1.5 text-sm">
        <Row label={t('registerSession.initialCash')} value={session?.initialCash ?? 0} />
        <Row label={t('registerSession.expectedCash')} value={settlement.expectedCash} />
        <Row label={t('registerSession.countedCash')} value={settlement.countedCash} />
        <div className={`border-t pt-1.5 font-semibold flex justify-between ${isSurplus ? 'text-success' : 'text-destructive'}`}>
          <span>{t('registerSession.difference')}</span>
          <span className="tabular-nums">{settlement.difference >= 0 ? '+' : ''}{settlement.difference.toFixed(2)}</span>
        </div>
        <p className="text-xs text-muted-foreground text-right">
          {isSurplus ? t('registerSession.sobrante') : t('registerSession.faltante')}
        </p>
      </div>
      {hasCashea && casheaSummary && (
        <div className="rounded-lg border border-border/60 bg-muted/30 p-3 space-y-1.5 text-sm">
          <div className="flex justify-between font-semibold">
            <span>{t('registerSession.casheaPending')}</span>
            <span className="tabular-nums">Bs. {casheaSummary.totalFinanced.toFixed(2)}</span>
          </div>
          {casheaSummary.totalFinancedUsd > 0 && (
            <div className="flex justify-between text-muted-foreground">
              <span>{t('registerSession.casheaPendingUsd')}</span>
              <span className="tabular-nums">$ {casheaSummary.totalFinancedUsd.toFixed(2)}</span>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {t('registerSession.casheaOrders')}: {casheaSummary.count}
          </p>
          <ul className="space-y-1 text-xs">
            {casheaSummary.orders.map((order) => (
              <li key={`${order.orderCode}-${order.amount}`} className="flex justify-between">
                <span>{order.orderCode}</span>
                <span className="tabular-nums">
                  {order.currency === 'USD' ? '$' : 'Bs.'} {order.amount.toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">Bs. {value.toFixed(2)}</span>
    </div>
  );
}
