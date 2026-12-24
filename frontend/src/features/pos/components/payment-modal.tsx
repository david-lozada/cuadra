'use client';

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useI18n } from '@/i18n';
import { PaymentMethod, type SalePayment } from '../models/pos.model';
import { usePosStore } from '@/stores/pos-store';
import { Banknote, Smartphone, ArrowRightLeft, CreditCard, HandCoins, Plus, X, Wallet } from 'lucide-react';
import { CollectionAccountInstructions } from '@/features/settings/payments/components/collection-account-instructions';
import {
  CASHEA_LEVELS,
  defaultDownPaymentPercent,
  downPaymentAmount,
  financedAmountFromCustomDownPayment,
  financedAmountFromDownPayment,
  type CasheaLine,
} from '../lib/cashea';

interface PaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  total: number;
  totalUsd: number;
  totalTax: number;
  totalTaxUsd: number;
  exchangeRate: number;
  withholdingAmount?: number;
  withholdingAmountUsd?: number;
  netToCollect?: number;
  netToCollectUsd?: number;
  customerId?: string | null;
  onPayment: (payments: SalePayment[]) => void;
}

const METHODS = [
  { value: PaymentMethod.Cash, labelKey: 'pos.payment.cash', Icon: Banknote },
  { value: PaymentMethod.PagoMovil, labelKey: 'pos.payment.pagoMovil', Icon: Smartphone },
  { value: PaymentMethod.Transfer, labelKey: 'pos.payment.transfer', Icon: ArrowRightLeft },
  { value: PaymentMethod.Card, labelKey: 'pos.payment.card', Icon: CreditCard },
  { value: PaymentMethod.Credit, labelKey: 'pos.payment.credit', Icon: HandCoins },
  { value: PaymentMethod.Cashea, labelKey: 'pos.payment.cashea', Icon: Wallet },
] as const;

const CURRENCIES = [
  { value: 'VES' as const, label: 'Bs.' },
  { value: 'USD' as const, label: 'USD' },
];

function methodIcon(method: PaymentMethod) {
  const m = METHODS.find((c) => c.value === method);
  if (!m) return null;
  const Icon = m.Icon;
  return <Icon className="h-4 w-4" />;
}

export function PaymentModal({
  open, onOpenChange, total, totalUsd, totalTax, totalTaxUsd,
  exchangeRate, withholdingAmount, netToCollect, netToCollectUsd, customerId, onPayment,
}: PaymentModalProps) {
  const { t, tp } = useI18n();
  const lines = usePosStore((s) => s.paymentLines);
  const addLine = usePosStore((s) => s.addPaymentLine);
  const removeLine = usePosStore((s) => s.removePaymentLine);
  const clearLines = usePosStore((s) => s.clearPaymentLines);
  const setLines = usePosStore((s) => s.setPaymentLines);
  const hasWithholding = (withholdingAmount ?? 0) > 0;
  const fullTotal = total + totalTax;
  const collectTotal = hasWithholding ? (netToCollect ?? fullTotal) : fullTotal;
  const collectTotalUsd = hasWithholding ? (netToCollectUsd ?? 0) : totalUsd + totalTaxUsd;

  const [showForm, setShowForm] = useState(false);
  const [editMethod, setEditMethod] = useState(PaymentMethod.Cash);
  const [editCurrency, setEditCurrency] = useState<'VES' | 'USD'>('VES');
  const [editAmount, setEditAmount] = useState('');
  const [error, setError] = useState('');
  const [casheaForm, setCasheaForm] = useState({
    level: 1,
    line: 'principal' as CasheaLine,
    downPaymentPercent: '60',
    customDownPayment: '',
    orderCode: '',
  });
  const casheaLevel = casheaForm.level;
  const casheaLine = casheaForm.line;
  const downPaymentPercent = casheaForm.downPaymentPercent;
  const customDownPayment = casheaForm.customDownPayment;
  const casheaOrderCode = casheaForm.orderCode;
  const amountRef = useRef<HTMLInputElement>(null);
  const orderCodeRef = useRef<HTMLInputElement>(null);

  const paidVes = lines.reduce((sum, l) => {
    if (l.currency === 'VES') return sum + l.amount;
    return sum + l.amount * exchangeRate;
  }, 0);
  const paidUsd = lines.reduce((sum, l) => {
    if (l.currency === 'USD') return sum + l.amount;
    return sum + l.amount / exchangeRate;
  }, 0);
  const remaining = collectTotal - paidVes;
  const remainingUsd = collectTotalUsd - paidUsd;
  const isExact = Math.abs(remaining) < 0.01;
  const isOver = remaining < 0;
  const remainingForCurrency = editCurrency === 'USD' ? remainingUsd : remaining;
  const parsedPercent = Number(downPaymentPercent);
  const parsedCustomDown = Number(customDownPayment);
  const financedPreview = customDownPayment.trim()
    ? financedAmountFromCustomDownPayment(Math.max(remainingForCurrency, 0), Number.isFinite(parsedCustomDown) ? parsedCustomDown : 0)
    : financedAmountFromDownPayment(
        Math.max(remainingForCurrency, 0),
        Number.isFinite(parsedPercent) ? parsedPercent : defaultDownPaymentPercent(casheaLevel),
      );
  const downPaymentPreview = customDownPayment.trim()
    ? Math.max(0, remainingForCurrency - financedPreview)
    : downPaymentAmount(
        Math.max(remainingForCurrency, 0),
        Number.isFinite(parsedPercent) ? parsedPercent : defaultDownPaymentPercent(casheaLevel),
      );

  const resetCasheaFields = (level = 1) => {
    setCasheaForm({
      level,
      line: 'principal',
      downPaymentPercent: String(defaultDownPaymentPercent(level)),
      customDownPayment: '',
      orderCode: '',
    });
  };

  const handleAddLine = () => {
    if (editMethod === PaymentMethod.Cashea) {
      const orderCode = casheaOrderCode.trim();
      if (!orderCode) {
        setError(t('pos.payment.casheaOrderCodeRequired'));
        return;
      }
      if (financedPreview <= 0) {
        setError(t('pos.payment.casheaFinancedRequired'));
        return;
      }
      addLine({
        method: PaymentMethod.Cashea,
        amount: financedPreview,
        currency: editCurrency,
        reference: orderCode,
        meta: {
          casheaLevel,
          downPaymentPercent: customDownPayment.trim()
            ? remainingForCurrency > 0
              ? Math.round((downPaymentPreview / remainingForCurrency) * 10000) / 100
              : 0
            : Number.isFinite(parsedPercent)
              ? parsedPercent
              : defaultDownPaymentPercent(casheaLevel),
          casheaLine,
        },
      });
      setEditAmount('');
      setEditMethod(PaymentMethod.Cash);
      setEditCurrency('VES');
      resetCasheaFields();
      setShowForm(false);
      setError('');
      return;
    }

    let amount = parseFloat(editAmount);
    if (isNaN(amount) || amount <= 0) return;

    if (editCurrency === 'USD' && exchangeRate > 0 && remainingUsd > 0) {
      const diff = Math.abs(amount - remainingUsd);
      if (diff > 0 && diff < 0.01) {
        amount = remainingUsd;
      }
    }

    addLine({ method: editMethod, amount, currency: editCurrency });
    setEditAmount('');
    setEditMethod(PaymentMethod.Cash);
    setEditCurrency('VES');
    setShowForm(false);
    setError('');
  };

  const handleRemoveLine = (index: number) => {
    removeLine(index);
    setError('');
  };

  const handleQuickAllCashVes = () => {
    if (collectTotal > 0) setLines([{ method: PaymentMethod.Cash, amount: collectTotal, currency: 'VES' }]);
  };

  const handleQuickAllCashUsd = () => {
    if (collectTotalUsd > 0) setLines([{ method: PaymentMethod.Cash, amount: collectTotalUsd, currency: 'USD' }]);
  };

  const handleQuickSplit = () => {
    const halfVes = collectTotal / 2;
    if (halfVes > 0) {
      setLines([
        { method: PaymentMethod.Cash, amount: halfVes, currency: 'VES' },
        { method: PaymentMethod.PagoMovil, amount: halfVes, currency: 'VES' },
      ]);
    }
  };

  const handleQuickAllCredit = () => {
    if (collectTotal > 0) {
      setLines([{ method: PaymentMethod.Credit, amount: collectTotal, currency: 'VES' }]);
    }
  };

  const handleConfirm = () => {
    const hasCredit = lines.some((l) => l.method === PaymentMethod.Credit && l.amount > 0);
    if (hasCredit && !customerId) {
      setError(t('pos.payment.creditNeedsCustomer'));
      return;
    }
    const missingCasheaCode = lines.some(
      (l) => l.method === PaymentMethod.Cashea && l.amount > 0 && !l.reference?.trim(),
    );
    if (missingCasheaCode) {
      setError(t('pos.payment.casheaOrderCodeRequired'));
      return;
    }
    const totalPaid = lines.reduce((sum, l) => {
      if (l.currency === 'VES') return sum + l.amount;
      return sum + l.amount * exchangeRate;
    }, 0);
    const diff = Math.abs(totalPaid - collectTotal);
    if (diff > 0.01) {
      setError(t('pos.payment.amountMismatch'));
      return;
    }
    setError('');
    const payments: SalePayment[] = [];
    for (const line of lines) {
      if (line.amount <= 0) continue;
      payments.push({
        method: line.method,
        amount: line.amount,
        currency: line.currency,
        ...(line.reference ? { reference: line.reference } : {}),
        ...(line.meta ? { meta: line.meta } : {}),
      });
    }

    onPayment(payments);
    clearLines();
    onOpenChange(false);
  };

  const handleOpenForm = () => {
    setShowForm(true);
    if (remaining > 0) {
      setEditAmount(remaining.toFixed(2));
      setEditCurrency('VES');
    } else if (collectTotalUsd > 0 && lines.length === 0) {
      setEditAmount(collectTotalUsd.toFixed(2));
      setEditCurrency('USD');
    }
    setTimeout(() => amountRef.current?.focus(), 50);
  };

  const handleMethodChange = (value: string) => {
    const method = Number(value) as PaymentMethod;
    setEditMethod(method);
    setError('');
    if (method === PaymentMethod.Cashea) {
      resetCasheaFields(1);
      setTimeout(() => orderCodeRef.current?.focus(), 50);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) { setShowForm(false); setError(''); } }}>
      <DialogContent keyboardNavigation={false}>
        <DialogHeader>
          <DialogTitle>{t('pos.payment.title')}</DialogTitle>
          <DialogDescription>{t('pos.payment.description')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <div className="text-2xl font-bold tabular-nums text-primary">Bs. {collectTotal.toFixed(2)}</div>
            {collectTotalUsd > 0 && (
              <div className="text-lg text-muted-foreground tabular-nums">$ {collectTotalUsd.toFixed(2)} USD</div>
            )}
            <div className="text-xs text-muted-foreground">{tp('pos.cart.rate', { rate: exchangeRate.toFixed(2) })}</div>
            {hasWithholding && (
              <div className="text-xs text-muted-foreground mt-1">
                {t('pos.withholding.invoiceTotal')}: Bs. {(total + totalTax).toFixed(2)}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handleQuickAllCashVes} disabled={collectTotal <= 0}>
              <Banknote className="h-3.5 w-3.5 mr-1" />
              {t('pos.payment.quickCashVes')}
            </Button>
            {collectTotalUsd > 0 && (
              <Button variant="outline" size="sm" onClick={handleQuickAllCashUsd}>
                <Banknote className="h-3.5 w-3.5 mr-1" />
                {t('pos.payment.quickCashUsd')}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={handleQuickSplit} disabled={collectTotal <= 0}>
              {t('pos.payment.quickSplit')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleQuickAllCredit}
              disabled={collectTotal <= 0 || !customerId}
              title={!customerId ? t('pos.payment.creditNeedsCustomer') : undefined}
            >
              <HandCoins className="h-3.5 w-3.5 mr-1" />
              {t('pos.payment.quickCredit')}
            </Button>
          </div>

          {lines.length > 0 && (
            <div className="space-y-2">
              {lines.map((line, i) => (
                <div key={i} className="flex items-center justify-between border border-border/50 rounded-lg p-2.5 pr-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-muted-foreground shrink-0">{methodIcon(line.method)}</span>
                    <span className="text-sm font-medium truncate">
                      {t(METHODS.find((m) => m.value === line.method)?.labelKey ?? '')}
                      {line.reference ? ` · ${line.reference}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold tabular-nums whitespace-nowrap">
                      {line.currency === 'USD' ? '$' : 'Bs.'} {line.amount.toFixed(2)}
                    </span>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleRemoveLine(i)} aria-label={t('pos.payment.remove')}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!showForm ? (
            <Button variant="outline" className="w-full border-dashed" onClick={handleOpenForm}>
              <Plus className="h-4 w-4 mr-1" />
              {t('pos.payment.addMethod')}
            </Button>
          ) : (
            <div className="border border-border/50 rounded-lg p-3 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('pos.payment.method')}</Label>
                  <Select value={String(editMethod)} onValueChange={handleMethodChange}>
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {METHODS.map((m) => (
                        <SelectItem key={m.value} value={String(m.value)}>{t(m.labelKey)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('pos.payment.currency')}</Label>
                  <Select value={editCurrency} onValueChange={(v) => setEditCurrency(v as 'VES' | 'USD')}>
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((c) => (
                        <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {(editMethod === PaymentMethod.PagoMovil ||
                editMethod === PaymentMethod.Transfer) && (
                <CollectionAccountInstructions
                  method={
                    editMethod === PaymentMethod.PagoMovil
                      ? 'pagoMovil'
                      : 'transfer'
                  }
                />
              )}
              {editMethod === PaymentMethod.Cashea ? (
                <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
                  <p className="text-xs text-muted-foreground">{t('pos.payment.casheaHelp')}</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">{t('pos.payment.casheaLevel')}</Label>
                      <Select
                        value={String(casheaLevel)}
                        onValueChange={(v) => {
                          const level = Number(v);
                          setCasheaForm((prev) => ({
                            ...prev,
                            level,
                            downPaymentPercent: String(defaultDownPaymentPercent(level)),
                            customDownPayment: '',
                          }));
                        }}
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CASHEA_LEVELS.map((level) => (
                            <SelectItem key={level} value={String(level)}>
                              {t('pos.payment.casheaLevel')} {level}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">{t('pos.payment.casheaLine')}</Label>
                      <Select value={casheaLine} onValueChange={(v) => setCasheaForm((prev) => ({ ...prev, line: v as CasheaLine }))}>
                        <SelectTrigger className="h-9">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="principal">{t('pos.payment.casheaLinePrincipal')}</SelectItem>
                          <SelectItem value="cotidiana">{t('pos.payment.casheaLineCotidiana')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">{t('pos.payment.casheaDownPaymentPercent')}</Label>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        className="h-9"
                        value={downPaymentPercent}
                        onChange={(e) => {
                          setCasheaForm((prev) => ({
                            ...prev,
                            downPaymentPercent: e.target.value,
                            customDownPayment: '',
                          }));
                        }}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">{t('pos.payment.casheaCustomDownPayment')}</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        className="h-9"
                        value={customDownPayment}
                        onChange={(e) => setCasheaForm((prev) => ({ ...prev, customDownPayment: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs" htmlFor="cashea-order-code">{t('pos.payment.casheaOrderCode')}</Label>
                    <Input
                      id="cashea-order-code"
                      ref={orderCodeRef}
                      className="h-9"
                      value={casheaOrderCode}
                      onChange={(e) => setCasheaForm((prev) => ({ ...prev, orderCode: e.target.value }))}
                      autoFocus
                    />
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{t('pos.payment.casheaDownPayment')}</span>
                    <span className="tabular-nums">
                      {editCurrency === 'USD' ? '$' : 'Bs.'} {downPaymentPreview.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold">
                    <span>{t('pos.payment.casheaFinanced')}</span>
                    <span className="tabular-nums">
                      {editCurrency === 'USD' ? '$' : 'Bs.'} {financedPreview.toFixed(2)}
                    </span>
                  </div>
                  <Button size="sm" className="h-9 w-full" onClick={handleAddLine}>{t('pos.payment.add')}</Button>
                </div>
              ) : (
                <div className="flex items-end gap-2">
                  <div className="space-y-1.5 flex-1">
                    <Label className="text-xs">{editCurrency === 'USD' ? t('pos.payment.amountUsd') : t('pos.payment.amountVes')}</Label>
                    <Input
                      ref={amountRef}
                      type="number"
                      step="0.01"
                      min="0"
                      className="h-9"
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleAddLine(); }}
                      autoFocus
                    />
                  </div>
                  <Button size="sm" className="h-9" onClick={handleAddLine}>{t('pos.payment.add')}</Button>
                </div>
              )}
            </div>
          )}

          <div className={`border border-border/50 rounded-lg p-3 space-y-1.5 ${
            isExact && lines.length > 0 ? 'bg-success-surface border-success/30' :
            isOver ? 'bg-danger-surface border-destructive/30' :
            paidVes > 0 ? 'bg-warning-surface border-warning/30' :
            'bg-muted/30'
          }`}>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{t('pos.payment.paid')}</span>
              <span className="tabular-nums">Bs. {paidVes.toFixed(2)}</span>
            </div>
            {remaining > 0 && exchangeRate > 0 && (
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{t('pos.payment.remainingUsd')}</span>
                <span className="tabular-nums">$ {remainingUsd.toFixed(2)}</span>
              </div>
            )}
            <div className={`flex justify-between text-sm font-semibold ${
              isExact && lines.length > 0 ? 'text-success' :
              isOver ? 'text-destructive' :
              'text-warning'
            }`}>
              <span>
                {isExact && lines.length > 0 ? t('pos.payment.complete') :
                 isOver ? t('pos.payment.excess') :
                 paidVes > 0 ? t('pos.payment.remaining') :
                 t('pos.payment.pending')}
              </span>
              <span className="tabular-nums">
                {isExact && lines.length > 0 ? '\u2713' :
                 paidVes > 0 ? `Bs. ${Math.abs(remaining).toFixed(2)}` :
                 `Bs. ${collectTotal.toFixed(2)}`}
              </span>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <Button className="w-full" size="lg" onClick={handleConfirm} disabled={lines.length === 0}>
            {t('pos.payment.confirm')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
