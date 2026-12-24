'use client';

import { useEffect, useState } from 'react';
import { DollarSign } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { SlideForm } from '@/components/ui/slide-form';
import { useI18n } from '@/i18n';
import { useSubscriptionPayment } from '../hooks/use-subscription-payment';
import type { Plan } from '../models/billing.model';
import { planAmountUsd, type BillingInterval } from '../lib/plan-price';
import { BillingDiscountFields } from './billing-discount-fields';
import type { DiscountQuote } from '../models/subscription-payment.model';
import { exchangeRateService } from '@/features/exchange-rates/services/exchange-rate.service';
import { vesEquivalent } from '../lib/pago-movil-form';
import { formatBcvRate } from '@/lib/exchange/format-bcv';

interface BillingCashProps {
  plan: Plan;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  interval?: BillingInterval;
  onSubmitted?: () => void;
}

export function BillingCash({
  plan,
  open,
  onOpenChange,
  interval = 'monthly',
  onSubmitted,
}: BillingCashProps) {
  const { t } = useI18n();
  const { submitting, create } = useSubscriptionPayment();
  const [error, setError] = useState('');
  const [quote, setQuote] = useState<DiscountQuote | null>(null);
  const [exchangeRate, setExchangeRate] = useState<number | null>(null);

  const originalUsd = planAmountUsd(plan, interval);
  const amountUsd = quote ? quote.finalAmountCents / 100 : originalUsd;
  const amountVes = vesEquivalent(amountUsd, exchangeRate);
  const isCourtesy = Boolean(quote?.isCourtesy);

  useEffect(() => {
    if (!open) return;
    exchangeRateService
      .getLatest()
      .then((day) => setExchangeRate(day?.rateBcvUsd ?? null))
      .catch(() => setExchangeRate(null));
  }, [open]);

  const handleSubmit = async () => {
    setError('');
    const ok = await create({
      planId: plan.id,
      method: isCourtesy ? 'courtesy' : 'cash_usd',
      billingInterval: interval,
      discountCode: quote?.code,
    });
    if (ok) {
      onSubmitted?.();
      onOpenChange(false);
    }
  };

  return (
    <SlideForm
      open={open}
      title={t('subscription.payment.cashTitle')}
      onClose={() => onOpenChange(false)}
      panel={
        <div className="space-y-6">
          <div className="rounded-lg border border-border/50 p-4 text-center">
            <p className="text-sm text-muted-foreground mb-1">{t('subscription.payment.amountToPay')}</p>
            <p className="text-3xl font-bold tabular-nums">${amountUsd.toFixed(2)}</p>
            {amountVes != null && exchangeRate != null && (
              <p className="text-sm text-muted-foreground mt-1">
                {formatBcvRate(amountVes)} {t('subscription.payment.atRate')} {formatBcvRate(exchangeRate)}
              </p>
            )}
          </div>
          <BillingDiscountFields
            planId={plan.id}
            interval={interval}
            originalAmountUsd={originalUsd}
            exchangeRate={exchangeRate}
            quote={quote}
            onQuoteChange={setQuote}
          />
          {!isCourtesy && (
          <div className="bg-muted rounded-lg p-3 text-sm space-y-2">
            <p className="leading-relaxed">{t('subscription.payment.cashInstructions')}</p>
          </div>
          )}
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <Button onClick={handleSubmit} disabled={submitting} className="w-full" size="lg">
            <DollarSign className="mr-2 h-5 w-5" />
            {submitting ? t('common.saving') : t('subscription.payment.cashSubmit')}
          </Button>
        </div>
      }
    >
      <></>
    </SlideForm>
  );
}
