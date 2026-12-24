'use client';

import { useState } from 'react';
import { FileDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useI18n } from '@/i18n';
import { getBankName } from '@/lib/venezuela-banks';
import { downloadSubscriptionInvoicePdf } from '@/lib/api/invoice-pdf';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import type { SubscriptionPayment } from '../models/subscription-payment.model';

function StatusBadge({ status }: { status: SubscriptionPayment['status'] }) {
  const { t } = useI18n();
  const colors: Record<string, string> = {
    pending: 'bg-warning-surface text-warning',
    approved: 'bg-success-surface text-success',
    rejected: 'bg-danger-surface text-destructive',
  };
  return (
    <Badge variant="outline" className={colors[status] ?? ''}>
      {t(`subscription.payment.status.${status}`)}
    </Badge>
  );
}

function methodLabel(method: SubscriptionPayment['method'], t: (key: string) => string) {
  if (method === 'pago_movil') return t('subscription.payment.pagoMovil');
  if (method === 'courtesy') return t('subscription.payment.courtesy');
  return t('subscription.payment.cashUsd');
}

function intervalLabel(interval: string | undefined, t: (key: string) => string) {
  return interval === 'annual' ? t('billing.annualShort') : t('billing.monthly');
}

export function BillingPaymentHistory({
  payments,
  loading,
}: {
  payments: SubscriptionPayment[];
  loading: boolean;
}) {
  const { t } = useI18n();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (payment: SubscriptionPayment) => {
    if (!payment.invoice?.id) return;
    setDownloadingId(payment.invoice.id);
    try {
      await downloadSubscriptionInvoicePdf(
        payment.invoice.id,
        payment.invoice.invoiceNumber,
      );
    } catch (err) {
      userFacingApiError(err, t('billing.invoice.error.download'));
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <Card>
      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-base">{t('subscription.payment.historyTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        {loading ? (
          <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
        ) : payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('subscription.payment.historyEmpty')}</p>
        ) : (
          <ul className="space-y-3">
            {payments.map((payment) => (
              <li key={payment.id} className="rounded-lg border border-border/60 p-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{payment.plan?.label ?? payment.planId}</p>
                  <StatusBadge status={payment.status} />
                </div>
                <p className="text-sm text-muted-foreground">
                  {intervalLabel(payment.billingInterval, t)} · ${Number(payment.amountUsd).toFixed(2)} ·{' '}
                  {methodLabel(payment.method, t)}
                </p>
                {payment.discountCodeSnapshot && (
                  <p className="text-xs text-muted-foreground">
                    {t('subscription.payment.discount.history')}: {payment.discountCodeSnapshot}
                    {payment.originalAmountUsd != null
                      ? ` · $${Number(payment.originalAmountUsd).toFixed(2)} → $${Number(payment.amountUsd).toFixed(2)}`
                      : ''}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {t('subscription.payment.submittedAt')}: {new Date(payment.createdAt).toLocaleDateString()}
                </p>
                {payment.reference && (
                  <p className="text-xs text-muted-foreground">
                    {t('subscription.payment.reference')}: {payment.reference}
                  </p>
                )}
                {payment.method === 'pago_movil' && (payment.bankId || payment.phoneNumber) && (
                  <p className="text-xs text-muted-foreground">
                    {payment.bankId ? getBankName(payment.bankId) : t('common.none')}
                    {payment.phoneNumber ? ` · ${payment.phoneNumber}` : ''}
                  </p>
                )}
                {payment.status === 'rejected' && payment.notes && (
                  <p className="text-sm text-destructive">
                    {t('subscription.payment.rejectionReason')}: {payment.notes}
                  </p>
                )}
                {payment.status === 'approved' && payment.invoice && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <p className="text-xs text-muted-foreground">
                      {t('billing.invoice.number')}: {payment.invoice.invoiceNumber}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      disabled={downloadingId === payment.invoice.id}
                      onClick={() => void handleDownload(payment)}
                    >
                      <FileDown className="mr-1 h-3.5 w-3.5" />
                      {t('billing.invoice.download')}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
