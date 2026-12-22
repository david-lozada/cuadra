'use client';

import { useState } from 'react';
import { DollarSign } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { SlideForm } from '@/components/ui/slide-form';
import { useI18n } from '@/i18n';
import { useSubscriptionPayment } from '../hooks/use-subscription-payment';
import type { Plan } from '../models/billing.model';
import { planAmountUsd, type BillingInterval } from '../lib/plan-price';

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

  const amountUsd = planAmountUsd(plan, interval);

  const handleSubmit = async () => {
    setError('');
    const ok = await create({
      planId: plan.id,
      method: 'cash_usd',
      billingInterval: interval,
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
          </div>
          <div className="bg-muted rounded-lg p-3 text-sm space-y-2">
            <p className="leading-relaxed">{t('subscription.payment.cashInstructions')}</p>
          </div>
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
