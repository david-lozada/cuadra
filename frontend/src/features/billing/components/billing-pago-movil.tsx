'use client';

import { useState, useRef, useEffect } from 'react';
import { Upload, X, Eye, Banknote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { SlideForm } from '@/components/ui/slide-form';
import { useI18n } from '@/i18n';
import { useSubscriptionPayment } from '../hooks/use-subscription-payment';
import { uploadFile } from '@/lib/api/upload';
import { ProofLink } from '@/components/ui/proof-link';
import type { Plan } from '../models/billing.model';
import { planAmountUsd, type BillingInterval } from '../lib/plan-price';
import { isPagoMovilFormComplete, vesEquivalent } from '../lib/pago-movil-form';
import { BillingDiscountFields } from './billing-discount-fields';
import type { DiscountQuote } from '../models/subscription-payment.model';
import { exchangeRateService } from '@/features/exchange-rates/services/exchange-rate.service';
import { formatBcvRate } from '@/lib/exchange/format-bcv';

import { VENEZUELA_BANKS, getBankName } from '@/lib/venezuela-banks';

interface BillingPagoMovilProps {
  plan: Plan;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  interval?: BillingInterval;
  onSubmitted?: () => void;
}

export function BillingPagoMovil({
  plan,
  open,
  onOpenChange,
  interval = 'monthly',
  onSubmitted,
}: BillingPagoMovilProps) {
  const { t } = useI18n();
  const { config, loadConfig, submitting, create } = useSubscriptionPayment();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [bankId, setBankId] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [reference, setReference] = useState('');
  const [proofImage, setProofImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [exchangeRate, setExchangeRate] = useState<number | null>(null);
  const [quote, setQuote] = useState<DiscountQuote | null>(null);

  const originalUsd = planAmountUsd(plan, interval);
  const amountUsd = quote ? quote.finalAmountCents / 100 : originalUsd;
  const amountVes = vesEquivalent(amountUsd, exchangeRate);
  const isCourtesy = Boolean(quote?.isCourtesy);

  useEffect(() => {
    if (open) {
      loadConfig();
      setError('');
      exchangeRateService
        .getLatest()
        .then((day) => setExchangeRate(day?.rateBcvUsd ?? null))
        .catch(() => setExchangeRate(null));
    }
  }, [open, loadConfig]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const path = await uploadFile(file);
      setProofImage(path);
    } catch (err) {
      setError(userFacingApiError(err, t('subscription.payment.error.upload')));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async () => {
    if (!isCourtesy && !isPagoMovilFormComplete({ bankId, phoneNumber, reference })) {
      setError(t('subscription.payment.error.pagoMovilIncomplete'));
      return;
    }
    setError('');
    const ok = await create({
      planId: plan.id,
      method: isCourtesy ? 'courtesy' : 'pago_movil',
      billingInterval: interval,
      bankId: isCourtesy ? undefined : bankId,
      phoneNumber: isCourtesy ? undefined : phoneNumber,
      reference: isCourtesy ? undefined : reference,
      proofImage: isCourtesy ? undefined : proofImage || undefined,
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
      title={t('subscription.payment.pagoMovilTitle')}
      onClose={() => onOpenChange(false)}
      panel={<div className="space-y-4">
          {!isCourtesy && config?.pagoMovil.phoneNumber && (
            <div className="bg-muted rounded-lg p-3 space-y-1 text-sm leading-relaxed">
              <p className="font-medium">{t('subscription.payment.depositTo')}</p>
              <p><span className="text-muted-foreground">{t('subscription.payment.bank')}:</span> {config.pagoMovil.bankId ? `${getBankName(config.pagoMovil.bankId)} (${config.pagoMovil.bankId})` : t('common.none')}</p>
              <p><span className="text-muted-foreground">{t('subscription.payment.phone')}:</span> {config.pagoMovil.phoneNumber}</p>
              {config.pagoMovil.idNumber && <p><span className="text-muted-foreground">ID:</span> {config.pagoMovil.idNumber}</p>}
            </div>
          )}
          <div className="rounded-lg border border-border/50 p-3 space-y-1">
            <p className="text-lg font-bold tabular-nums">${amountUsd.toFixed(2)}</p>
            {amountVes != null && exchangeRate != null && (
              <p className="text-sm text-muted-foreground">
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
            <>
          <div className="space-y-2">
            <Label>{t('subscription.payment.yourBank')}</Label>
            <Select value={bankId} onValueChange={setBankId}>
              <SelectTrigger><SelectValue placeholder={t('subscription.payment.selectBank')} /></SelectTrigger>
              <SelectContent>
                {VENEZUELA_BANKS.map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>{t('subscription.payment.yourPhone')}</Label>
            <Input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="04141234567" />
          </div>
          <div className="space-y-2">
            <Label>{t('subscription.payment.reference')} *</Label>
            <Input value={reference} onChange={(e) => setReference(e.target.value)} required placeholder="Nro. de referencia" />
          </div>
          <div className="space-y-2">
            <Label>{t('subscription.payment.proofImage')}</Label>
            {proofImage ? (
              <div className="flex items-center gap-2">
                <ProofLink path={proofImage} className="text-sm truncate flex-1">
                  <Eye className="h-4 w-4" /> {proofImage.split('/').pop()}
                </ProofLink>
                <Button type="button" variant="ghost" size="icon" onClick={() => setProofImage('')} aria-label={t('common.delete')}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={handleFileSelect} />
                <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                  <Upload className="mr-2 h-4 w-4" />
                  {uploading ? t('common.uploading') : t('common.selectFile')}
                </Button>
              </div>
            )}
          </div>
            </>
          )}
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <Button type="button" onClick={handleSubmit} disabled={submitting} className="w-full">
            <Banknote className="mr-2 h-4 w-4" />
            {submitting ? t('common.saving') : t('subscription.payment.submit')}
          </Button>
        </div>
      }
    >
      <></>
    </SlideForm>
  );
}
