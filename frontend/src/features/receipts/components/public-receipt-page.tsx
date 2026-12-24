'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { formatBs, formatUsd } from '@/features/pos/lib/pos-pricing';
import { fetchPublicReceipt } from '../services/receipt-share.service';
import type { PublicReceipt } from '../models/public-receipt.model';

const METHOD_KEYS: Record<number, string> = {
  1: 'pos.payment.cash',
  2: 'pos.payment.pagoMovil',
  3: 'pos.payment.transfer',
  4: 'pos.payment.card',
  5: 'pos.payment.mixed',
  6: 'pos.payment.credit',
  7: 'pos.payment.cashea',
};

export default function PublicReceiptPage() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [receipt, setReceipt] = useState<PublicReceipt | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setError(true);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchPublicReceipt(token)
      .then((data) => {
        if (!cancelled) {
          setReceipt(data);
          setError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground">
      <div className="mx-auto w-full max-w-md">
        {loading && (
          <p className="text-center text-sm text-muted-foreground">{t('receipt.public.loading')}</p>
        )}
        {!loading && error && (
          <p className="text-center text-sm text-muted-foreground">{t('receipt.public.notFound')}</p>
        )}
        {!loading && receipt && (
          <article className="rounded-2xl border border-border bg-card p-5 shadow-sm print:border-0 print:shadow-none">
            <header className="border-b border-dashed border-border pb-4 text-center">
              <p className="text-xl font-bold">{receipt.storeName}</p>
              {receipt.taxId && (
                <p className="text-xs text-muted-foreground">RIF: {receipt.taxId}</p>
              )}
              <p className="mt-2 text-sm font-semibold">
                {t('receipt.public.title')} #{receipt.saleCode ?? '—'}
              </p>
              {receipt.date && (
                <p className="text-xs text-muted-foreground">
                  {new Date(receipt.date).toLocaleString('es-VE')}
                </p>
              )}
              {receipt.customerName && (
                <p className="mt-2 text-sm">{receipt.customerName}</p>
              )}
            </header>

            <ul className="space-y-2 border-b border-dashed border-border py-4 text-sm">
              {receipt.items.map((item) => (
                <li
                  key={`${item.name}-${item.quantity}-${item.unitPrice}-${item.subtotal}`}
                  className="flex justify-between gap-3"
                >
                  <span>
                    {item.quantity}× {item.name}
                  </span>
                  <span className="tabular-nums font-medium">{formatBs(item.subtotal)}</span>
                </li>
              ))}
            </ul>

            <div className="space-y-1 py-4 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>{t('receipt.public.subtotal')}</span>
                <span className="tabular-nums">
                  {formatUsd(receipt.subtotalUsd)} · {formatBs(receipt.subtotal)}
                </span>
              </div>
              {receipt.tax > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>{t('receipt.public.tax')}</span>
                  <span className="tabular-nums">
                    {formatUsd(receipt.taxUsd)} · {formatBs(receipt.tax)}
                  </span>
                </div>
              )}
              {receipt.withholding > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>{t('receipt.public.withholding')}</span>
                  <span className="tabular-nums">
                    -{formatUsd(receipt.withholdingUsd)} · -{formatBs(receipt.withholding)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
                <span>{t('receipt.public.total')}</span>
                <span className="tabular-nums">
                  {formatUsd(receipt.totalUsd)} · {formatBs(receipt.total)}
                </span>
              </div>
            </div>

            {receipt.payments.length > 0 && (
              <div className="border-t border-dashed border-border pt-3 text-xs text-muted-foreground">
                {receipt.payments.map((payment) => (
                  <p
                    key={`${payment.method}-${payment.amount}-${payment.currency}`}
                    className="flex justify-between"
                  >
                    <span>{t(METHOD_KEYS[payment.method] ?? 'pos.payment.cash')}</span>
                    <span className="tabular-nums">
                      {payment.currency === 'USD'
                        ? formatUsd(payment.amount)
                        : formatBs(payment.amount)}
                    </span>
                  </p>
                ))}
              </div>
            )}

            <div className="mt-4 print:hidden">
              <Button type="button" className="w-full" onClick={() => window.print()}>
                <Printer className="mr-2 h-4 w-4" />
                {t('receipt.public.print')}
              </Button>
            </div>

            <footer className="mt-5 border-t border-border pt-3 text-center text-xs text-muted-foreground">
              <a href="https://cuadra.app" className="underline-offset-2 hover:underline">
                {t('receipt.public.footer')}
              </a>
            </footer>
          </article>
        )}
      </div>
    </main>
  );
}
