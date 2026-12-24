'use client';

import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import apiClient from '@/lib/api/api-client';
import { localDb, type LocalSale, type SaleServerStatus } from '@/lib/sync/db';
import type { SaleItem, SalePayment, CreateSaleRequest } from '../models/pos.model';
import { PaymentMethod } from '../models/pos.model';
import { sileo } from 'sileo';
import { toastUserFacingApiError } from '@/lib/api/user-facing-api-error';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';
import { WhatsAppReceiptActions } from '@/features/receipts/components/whatsapp-receipt-actions';

function isServerSaleId(id: string | undefined): boolean {
  return !!id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

interface SaleDetailModalProps {
  sale: LocalSale | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStatusChange?: (status: SaleServerStatus) => void;
}

const METHOD_LABELS: Record<number, string> = {
  [PaymentMethod.Cash]: 'Efectivo',
  [PaymentMethod.PagoMovil]: 'Pago Móvil',
  [PaymentMethod.Transfer]: 'Transferencia',
  [PaymentMethod.Card]: 'Tarjeta',
  [PaymentMethod.Mixed]: 'Mixto',
  [PaymentMethod.Credit]: 'Crédito',
  [PaymentMethod.Cashea]: 'Cashea',
};

export function SaleDetailModal({ sale, open, onOpenChange, onStatusChange }: SaleDetailModalProps) {
  const { t, tp } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canAnnul = hasMinLevel(effectiveRoleSlug, 60);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<CreateSaleRequest | null>(null);
  const [productNames, setProductNames] = useState<Record<string, string>>({});
  const [customerLabel, setCustomerLabel] = useState('');
  const [customerPhone, setCustomerPhone] = useState<string | undefined>();
  const [storeName, setStoreName] = useState('Cuadra');
  const [status, setStatus] = useState<SaleServerStatus | undefined>(sale?.serverStatus);
  const [acting, setActing] = useState(false);
  const [annulOpen, setAnnulOpen] = useState(false);
  const [reason, setReason] = useState('');

  useEffect(() => {
    setStatus(sale?.serverStatus);
    setAnnulOpen(false);
    setReason('');
  }, [sale]);

  useEffect(() => {
    if (!open || !sale) return;

    const load = async () => {
      setLoading(true);
      try {
        let raw = sale.data;
        if (typeof raw === 'string') raw = JSON.parse(raw);
        const d = raw as CreateSaleRequest;

        const items = Array.isArray(d.items) ? (d.items as SaleItem[]) : [];
        const ids = [...new Set(items.map((i) => i.productId))];
        const products = await localDb.products.bulkGet(ids);
        const names: Record<string, string> = {};
        for (const p of products) {
          if (p) names[p.id] = p.name;
        }

        let nextStoreName = 'Cuadra';
        try {
          const company = await localDb.companies.orderBy('id').first();
          if (company?.companyName) nextStoreName = company.companyName;
        } catch (err) {
          console.warn(err);
        }

        let nextCustomerLabel = '';
        let nextCustomerPhone: string | undefined;
        if (typeof d.idCustomer === 'string' && d.idCustomer.length > 0) {
          const c = await localDb.customers.get(d.idCustomer);
          if (c) {
            nextCustomerLabel = `${c.firstName} ${c.lastName} · ${c.taxId}`;
            nextCustomerPhone = c.phone;
          }
        }

        setData(d);
        setProductNames(names);
        setStoreName(nextStoreName);
        setCustomerLabel(nextCustomerLabel);
        setCustomerPhone(nextCustomerPhone);
      } catch (err) {
        setData(null);
        toastUserFacingApiError(err, 'Error al cargar detalles');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [open, sale]);

  const items = data && Array.isArray(data.items) ? (data.items as SaleItem[]) : [];
  const subtotal = data?.amount ?? 0;
  const tax = data?.totalTax ?? 0;
  const withholding = data?.withholdingAmount ?? 0;
  const grandTotal = subtotal + tax - withholding;
  const subtotalUsd = data?.amountUsd ?? 0;
  const taxUsd = data?.totalTaxUsd ?? 0;
  const withholdingUsd = data?.withholdingAmountUsd ?? 0;
  const grandTotalUsd = subtotalUsd + taxUsd - withholdingUsd;
  const hasWithholding = withholding > 0;
  const canMutate = isServerSaleId(sale?.localId);

  async function issueSale() {
    if (!sale || !canMutate) return;
    setActing(true);
    try {
      await apiClient.post(`/sales/${sale.localId}/issue`);
      setStatus('ISSUED');
      onStatusChange?.('ISSUED');
      sileo.success({ description: t('pos.sales.issued') });
    } catch (err) {
      toastUserFacingApiError(err, t('pos.sales.error.issue'));
    } finally {
      setActing(false);
    }
  }

  async function annulSale() {
    if (!sale || !canMutate || reason.trim().length === 0) return;
    setActing(true);
    try {
      await apiClient.post(`/sales/${sale.localId}/annul`, { reason: reason.trim() });
      setStatus('ANNULLED');
      setAnnulOpen(false);
      setReason('');
      onStatusChange?.('ANNULLED');
      sileo.success({ description: t('pos.sales.annulled') });
    } catch (err) {
      toastUserFacingApiError(err, t('pos.sales.error.annul'));
    } finally {
      setActing(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-mono text-sm">{data?.code}</DialogTitle>
          <DialogDescription className="sr-only">{t('pos.sales.detail')}</DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : !data ? (
          <p className="text-sm text-muted-foreground text-center py-4">{t('pos.sales.error.load')}</p>
        ) : (
          <div className="space-y-3 text-sm">
            {status && (
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                {t(`pos.sales.status.${status.toLowerCase()}`)}
              </p>
            )}
            {customerLabel && (
              <p className="text-muted-foreground">{customerLabel}</p>
            )}

            <div className="border border-border/50 rounded-lg divide-y">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between px-3 py-2">
                  <div>
                    <p className="font-medium">{productNames[item.productId] ?? `#${item.productId}`}</p>
                    <p className="text-xs text-muted-foreground">{item.quantity} × Bs. {item.unitPrice.toFixed(2)}</p>
                  </div>
                  <span className="font-semibold tabular-nums">Bs. {item.subtotal.toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-xs text-muted-foreground">
              <div className="flex justify-between">
                <span>{t('pos.cart.subtotal')}</span>
                <span className="tabular-nums">Bs. {subtotal.toFixed(2)}</span>
              </div>
              {tax > 0 && (
                <div className="flex justify-between">
                  <span>{t('pos.cart.tax')}</span>
                  <span className="tabular-nums">Bs. {tax.toFixed(2)}</span>
                </div>
              )}
              {hasWithholding && (
                <div className="flex justify-between text-destructive">
                  <span>{tp('pos.withholding.rate', { percentage: String(data.withholdingPercentage) })}</span>
                  <span className="tabular-nums">-Bs. {withholding.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-foreground pt-1 border-t border-border/50">
                <span>{t('pos.cart.totalVes')}</span>
                <span className="tabular-nums text-primary">Bs. {grandTotal.toFixed(2)}</span>
              </div>
              {grandTotalUsd > 0 && (
                <div className="flex justify-between">
                  <span>{t('pos.cart.totalUsd')}</span>
                  <span className="tabular-nums">$ {grandTotalUsd.toFixed(2)}</span>
                </div>
              )}
              {data.exchangeRate > 0 && (
                <p className="text-right">
                  {tp('pos.cart.rate', { rate: data.exchangeRate.toFixed(2) })}
                </p>
              )}
            </div>

            {data.payments && data.payments.length > 0 && (
              <div className="text-xs text-muted-foreground border-t border-border/50 pt-2">
                {data.payments.map((p: SalePayment, i: number) => (
                  <p key={i}>{METHOD_LABELS[p.method] ?? '—'}: {p.currency} {p.amount.toFixed(2)}</p>
                ))}
              </div>
            )}

            {canMutate && status === 'DRAFT' && (
              <Button className="w-full" onClick={() => void issueSale()} disabled={acting}>
                {acting ? t('common.processing') : t('pos.sales.issue')}
              </Button>
            )}
            {canMutate && canAnnul && status === 'ISSUED' && !annulOpen && (
              <Button variant="destructive" className="w-full" onClick={() => setAnnulOpen(true)} disabled={acting}>
                {t('pos.sales.annul')}
              </Button>
            )}
            {canMutate && canAnnul && status === 'ISSUED' && annulOpen && (
              <div className="space-y-2">
                <Label htmlFor="annul-reason">{t('pos.sales.annulReason')}</Label>
                <Input
                  id="annul-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder={t('pos.sales.annulReasonPlaceholder')}
                  maxLength={500}
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      setAnnulOpen(false);
                      setReason('');
                    }}
                    disabled={acting}
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button
                    variant="destructive"
                    className="flex-1"
                    onClick={() => void annulSale()}
                    disabled={acting || reason.trim().length === 0}
                  >
                    {acting ? t('common.processing') : t('pos.sales.annul')}
                  </Button>
                </div>
              </div>
            )}

            {status !== 'ANNULLED' && status !== 'DRAFT' && (
              <WhatsAppReceiptActions
                saleId={sale?.localId}
                saleCode={data.code}
                clientMutationId={sale?.clientMutationId}
                customerPhone={customerPhone}
                storeName={storeName}
                totalUsd={grandTotalUsd}
                totalBs={grandTotal}
              />
            )}

            <Button variant="outline" className="w-full" onClick={() => onOpenChange(false)}>
              {t('pos.receipt.close')}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
