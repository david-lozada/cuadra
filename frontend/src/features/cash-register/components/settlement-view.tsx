'use client';

import { useI18n } from '@/i18n';
import type { CasheaSummary } from '../models/cash-register.model';

interface SettlementViewProps {
  settlement: {
    expectedCash: number;
    countedCash: number;
    difference: number;
    expectedCashUsd?: number | null;
    countedCashUsd?: number | null;
    differenceUsd?: number | null;
  };
  session: {
    initialCash: number;
    initialCashUsd?: number | null;
    openedAt: string;
    closedAt?: string | null;
    cashRegister?: { name: string; code: string } | null;
  } | null;
  casheaSummary?: CasheaSummary | null;
}

function money(value: number | null | undefined): number {
  return Number(value) || 0;
}

function differenceLabel(difference: number, t: (key: string) => string): string {
  if (Math.abs(difference) < 0.005) return t('registerSession.cuadrado');
  return difference > 0 ? t('registerSession.sobrante') : t('registerSession.faltante');
}

export default function SettlementView({ settlement, session, casheaSummary }: SettlementViewProps) {
  const { t } = useI18n();
  const hasCashea = (casheaSummary?.count ?? 0) > 0;
  const expectedCashUsd = money(settlement.expectedCashUsd);
  const countedCashUsd = money(settlement.countedCashUsd);
  const differenceUsd =
    settlement.differenceUsd == null ? countedCashUsd - expectedCashUsd : money(settlement.differenceUsd);

  return (
    <div className="space-y-3">
      <div className="text-center border-b pb-3">
        <p className="text-sm text-muted-foreground">{t('registerSession.cerrar')}</p>
        {session?.cashRegister && (
          <p className="font-semibold">{session.cashRegister.name} ({session.cashRegister.code})</p>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <CurrencyArqueo
          title={t('registerSession.bolivares')}
          prefix="Bs."
          initialCash={money(session?.initialCash)}
          expectedCash={money(settlement.expectedCash)}
          countedCash={money(settlement.countedCash)}
          difference={money(settlement.difference)}
        />
        <CurrencyArqueo
          title={t('registerSession.dolares')}
          prefix="$"
          initialCash={money(session?.initialCashUsd)}
          expectedCash={expectedCashUsd}
          countedCash={countedCashUsd}
          difference={differenceUsd}
        />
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

function CurrencyArqueo({
  title,
  prefix,
  initialCash,
  expectedCash,
  countedCash,
  difference,
}: {
  title: string;
  prefix: string;
  initialCash: number;
  expectedCash: number;
  countedCash: number;
  difference: number;
}) {
  const { t } = useI18n();
  const balanced = Math.abs(difference) < 0.005;
  const surplus = difference > 0;

  return (
    <div className="rounded-lg border border-border/60 bg-muted/30 p-3 space-y-1.5 text-sm">
      <p className="font-semibold">{title}</p>
      <Row label={t('registerSession.initialCash')} prefix={prefix} value={initialCash} />
      <Row label={t('registerSession.expectedCash')} prefix={prefix} value={expectedCash} />
      <Row label={t('registerSession.countedCash')} prefix={prefix} value={countedCash} />
      <div className={`border-t pt-1.5 font-semibold flex justify-between ${balanced ? 'text-muted-foreground' : surplus ? 'text-success' : 'text-destructive'}`}>
        <span>{t('registerSession.difference')}</span>
        <span className="tabular-nums">{difference >= 0 ? '+' : ''}{difference.toFixed(2)}</span>
      </div>
      <p className="text-xs text-muted-foreground text-right">
        {differenceLabel(difference, t)}
      </p>
    </div>
  );
}

function Row({ label, prefix, value }: { label: string; prefix: string; value: number }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{prefix} {value.toFixed(2)}</span>
    </div>
  );
}
