'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import { toastUserFacingApiError } from '@/lib/api/user-facing-api-error';
import { formatBcvRate } from '@/lib/exchange/format-bcv';
import { vesEquivalent } from '../lib/pago-movil-form';
import { subscriptionPaymentService } from '../services/subscription-payment.service';
import type { DiscountQuote } from '../models/subscription-payment.model';
import type { BillingInterval } from '../lib/plan-price';

export function BillingDiscountFields({
  planId,
  interval,
  originalAmountUsd,
  exchangeRate,
  quote,
  onQuoteChange,
}: {
  planId: string;
  interval: BillingInterval;
  originalAmountUsd: number;
  exchangeRate: number | null;
  quote: DiscountQuote | null;
  onQuoteChange: (quote: DiscountQuote | null) => void;
}) {
  const { t, tp } = useI18n();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [applying, setApplying] = useState(false);
  const onQuoteChangeRef = useRef(onQuoteChange);

  useEffect(() => {
    onQuoteChangeRef.current = onQuoteChange;
  }, [onQuoteChange]);

  useEffect(() => {
    let cancelled = false;
    subscriptionPaymentService
      .getActiveDiscount({ planId, billingInterval: interval })
      .then((active) => {
        if (!cancelled && active) {
          onQuoteChangeRef.current(active);
          setOpen(true);
        }
      })
      .catch(() => {
        /* renewal lookup is optional */
      });
    return () => {
      cancelled = true;
    };
  }, [planId, interval]);

  const apply = async () => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setApplying(true);
    try {
      const next = await subscriptionPaymentService.validateDiscount({
        code: trimmed,
        planId,
        billingInterval: interval,
      });
      onQuoteChange(next);
    } catch (err) {
      toastUserFacingApiError(err, t('subscription.payment.discount.error.apply'));
    } finally {
      setApplying(false);
    }
  };

  const finalUsd = quote ? quote.finalAmountCents / 100 : originalAmountUsd;
  const originalUsd = quote ? quote.originalAmountCents / 100 : originalAmountUsd;
  const discountUsd = quote ? quote.discountAmountCents / 100 : 0;
  const finalVes = vesEquivalent(finalUsd, exchangeRate);
  const originalVes = vesEquivalent(originalUsd, exchangeRate);
  const discountVes = vesEquivalent(discountUsd, exchangeRate);

  return (
    <div className="space-y-3">
      {!quote && (
        <div className="space-y-2">
          {!open ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-auto px-0 text-sm"
              onClick={() => setOpen(true)}
            >
              {t('subscription.payment.discount.prompt')}
            </Button>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="billing-discount-code">
                {t('subscription.payment.discount.prompt')}
              </Label>
              <div className="flex gap-2">
                <Input
                  id="billing-discount-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder={t('subscription.payment.discount.placeholder')}
                  autoCapitalize="characters"
                />
                <Button type="button" variant="outline" onClick={() => void apply()} disabled={applying}>
                  {applying
                    ? t('subscription.payment.discount.applying')
                    : t('subscription.payment.discount.apply')}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {quote && (
        <div className="rounded-lg border border-border/50 p-3 space-y-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">{t('subscription.payment.discount.subtotal')}</span>
            <span className="tabular-nums">
              ${originalUsd.toFixed(2)}
              {originalVes != null ? ` · ${formatBcvRate(originalVes)}` : ''}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">
              {tp('subscription.payment.discount.discountLine', { code: quote.code })}
            </span>
            <span className="tabular-nums text-success">
              -${discountUsd.toFixed(2)}
              {discountVes != null ? ` · ${formatBcvRate(discountVes)}` : ''}
            </span>
          </div>
          <div className="flex justify-between gap-3 font-medium">
            <span>{t('subscription.payment.discount.total')}</span>
            <span className="tabular-nums">
              ${finalUsd.toFixed(2)}
              {finalVes != null ? ` · ${formatBcvRate(finalVes)}` : ''}
            </span>
          </div>
          {quote.isCourtesy && (
            <p className="text-xs text-muted-foreground leading-relaxed pt-1">
              {t('subscription.payment.discount.courtesyHint')}
            </p>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-0"
            onClick={() => {
              onQuoteChange(null);
              setCode('');
            }}
          >
            {t('subscription.payment.discount.remove')}
          </Button>
        </div>
      )}
    </div>
  );
}
