'use client';

import { forwardRef, useImperativeHandle, useMemo, useState, type ReactNode } from 'react';
import {
  Banknote,
  Check,
  CreditCard,
  DollarSign,
  Minus,
  Pause,
  Plus,
  ShoppingCart,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import type { CartItem, SalePayment } from '../models/pos.model';
import {
  buildFastCheckoutPayments,
  cashChange,
  isCashMethod,
  parseAmount,
  type FastPayMethod,
} from '../lib/pos-checkout';
import { formatBs, formatUsd } from '../lib/pos-pricing';
import { CollectionAccountInstructions } from '@/features/settings/payments/components/collection-account-instructions';

interface CartPanelProps {
  items: CartItem[];
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
  onClear: () => void;
  onPark: () => void;
  total: number;
  totalUsd: number;
  totalTax: number;
  totalTaxUsd: number;
  exchangeRate: number;
  withholdingPercentage: number | null;
  withholdingAmount: number;
  netToCollect: number;
  netToCollectUsd: number;
  customerSlot: ReactNode;
  onFastCheckout: (payments: SalePayment[]) => void;
  onOpenMixedPayment: () => void;
  onBackToCatalog?: () => void;
  checkoutDisabled?: boolean;
  checkoutDisabledReason?: string;
  onOpenRegister?: () => void;
}

export interface CartPanelHandle {
  checkout: () => void;
}

const METHODS: { id: FastPayMethod; labelKey: string; Icon: typeof Banknote }[] = [
  { id: 'pagoMovil', labelKey: 'pos.payment.pagoMovil', Icon: Smartphone },
  { id: 'cashVes', labelKey: 'pos.payment.cashVes', Icon: Banknote },
  { id: 'cashUsd', labelKey: 'pos.payment.cashUsd', Icon: DollarSign },
  { id: 'card', labelKey: 'pos.payment.cardPoint', Icon: CreditCard },
];

export const CartPanel = forwardRef<CartPanelHandle, CartPanelProps>(function CartPanel(
  {
    items,
    onUpdateQuantity,
    onRemove,
    onClear,
    onPark,
    total,
    totalUsd,
    totalTax,
    totalTaxUsd,
    exchangeRate,
    withholdingPercentage,
    withholdingAmount,
    netToCollect,
    netToCollectUsd,
    customerSlot,
    onFastCheckout,
    onOpenMixedPayment,
    onBackToCatalog,
    checkoutDisabled = false,
    checkoutDisabledReason,
    onOpenRegister,
  },
  ref,
) {
  const { t, tp } = useI18n();
  const hasWithholding = withholdingPercentage != null && withholdingAmount > 0;
  const collectTotal = hasWithholding ? netToCollect : total + totalTax;
  const collectTotalUsd = hasWithholding ? netToCollectUsd : totalUsd + totalTaxUsd;
  const [method, setMethod] = useState<FastPayMethod>('cashVes');
  const [tender, setTender] = useState({ key: '', value: '' });
  const [error, setError] = useState({ key: '', message: '' });

  const due = method === 'cashUsd' ? collectTotalUsd : collectTotal;
  const dueLabel = method === 'cashUsd' ? formatUsd(collectTotalUsd) : formatBs(collectTotal);
  const dueKey = `${method}:${due.toFixed(2)}:${items.length}`;
  const received = tender.key === dueKey
    ? tender.value
    : items.length > 0 && due > 0
      ? due.toFixed(2)
      : '';
  const visibleError = error.key === dueKey ? error.message : '';

  const receivedValue = parseAmount(received);
  const change = isCashMethod(method) && receivedValue != null ? cashChange(receivedValue, due) : isCashMethod(method) ? 0 : null;

  const taxLabel = useMemo(() => {
    const rates = [...new Set(items.map((item) => item.taxPercentage).filter((rate): rate is number => rate != null))];
    if (rates.length === 1) return tp('pos.cart.taxRate', { percentage: String(rates[0]) });
    return t('pos.cart.tax');
  }, [items, t, tp]);

  const submit = () => {
    if (items.length === 0 || checkoutDisabled) return;
    if (isCashMethod(method)) {
      const tendered = receivedValue ?? due;
      if (cashChange(tendered, due) == null) {
        setError({ key: dueKey, message: t('pos.payment.insufficientCash') });
        return;
      }
    }
    setError({ key: '', message: '' });
    onFastCheckout(buildFastCheckoutPayments(method, collectTotal, collectTotalUsd));
  };

  useImperativeHandle(ref, () => ({ checkout: submit }));

  return (
    <aside
      data-testid="cart"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-[#2e3843] bg-[#1c2229]"
    >
      <div className="flex items-center gap-2 border-b border-[#2e3843] px-3.5 py-3">
        {onBackToCatalog && (
          <button
            type="button"
            onClick={onBackToCatalog}
            className="mr-1 shrink-0 rounded-[7px] border border-[#2e3843] px-2 py-1 text-[12px] font-semibold text-[#5eead4] lg:hidden"
          >
            {t('pos.cart.backToCatalog')}
          </button>
        )}
        <h2 className="truncate text-[14.5px] font-bold text-[#e6edf3]">{t('pos.cart.currentSale')}</h2>
        <span className="inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded-full bg-[#262e37] px-2 text-[11px] font-semibold tabular-nums text-[#a9b6c2]">
          {tp('pos.cart.productCount', { count: String(items.length) })}
        </span>
        <div className="ml-auto flex gap-1.5">
          <button
            type="button"
            onClick={onPark}
            disabled={items.length === 0}
            className="inline-flex h-[26px] items-center gap-1 rounded-[7px] border border-[#2e3843] bg-[#1c2229] px-2 text-[11.5px] font-semibold text-[#e6edf3] disabled:opacity-40"
          >
            <Pause className="h-3 w-3" aria-hidden />
            {t('pos.cart.park')}
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={items.length === 0}
            aria-label={t('pos.cart.clear')}
            className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[7px] border border-[#2e3843] text-[#fca5a5] disabled:opacity-40"
          >
            <Trash2 className="h-3 w-3" aria-hidden />
          </button>
        </div>
      </div>

      <div className="px-3.5 pt-2.5 pb-1">{customerSlot}</div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3.5">
        {items.length === 0 ? (
          <div className="flex h-full min-h-[120px] flex-col items-center justify-center text-[#93a1ae]">
            <ShoppingCart className="mb-3 h-10 w-10 opacity-40" />
            <p className="text-sm font-medium">{t('pos.cart.empty')}</p>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.productId} className="flex items-center gap-2.5 border-b border-[#232b34] py-2 last:border-b-0">
              <div className="flex items-center gap-0.5 rounded-[7px] border border-[#2e3843] bg-[#14181d] p-0.5">
                <button
                  type="button"
                  aria-label={t('pos.cart.decrease')}
                  className="grid h-5 w-5 place-items-center rounded-[5px] text-[#a9b6c2] hover:bg-[#262e37]"
                  onClick={() => onUpdateQuantity(item.productId, item.quantity - 1)}
                >
                  <Minus className="h-3 w-3" />
                </button>
                <b className="w-5 text-center text-[12.5px] tabular-nums text-[#e6edf3]">{item.quantity}</b>
                <button
                  type="button"
                  aria-label={t('pos.cart.increase')}
                  className="grid h-5 w-5 place-items-center rounded-[5px] text-[#a9b6c2] hover:bg-[#262e37]"
                  onClick={() => onUpdateQuantity(item.productId, item.quantity + 1)}
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-semibold text-[#e6edf3]">{item.name}</p>
                <p className="mt-px truncate text-[11px] tabular-nums text-[#7d8b99]">
                  {tp('pos.cart.unitEach', { price: formatBs(item.unitPrice) })}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('pos.cart.remove')}
                className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-[#93a1ae] hover:text-[#fca5a5]"
                onClick={() => onRemove(item.productId)}
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <p className="shrink-0 text-[12.5px] font-semibold tabular-nums text-[#e6edf3]">{formatBs(item.subtotal)}</p>
            </div>
          ))
        )}
      </div>

      <div className="shrink-0 border-t border-[#2e3843] bg-[#1a2027] px-3.5 pt-2 pb-2.5 lg:pt-2.5 lg:pb-3.5">
        <div className="space-y-0.5">
          <div className="flex justify-between text-[12.5px] text-[#93a1ae]">
            <span>{t('pos.cart.subtotal')}</span>
            <b className="font-medium tabular-nums text-[#c9d4de]">{formatBs(total)}</b>
          </div>
          {totalTax > 0 && (
            <div className="flex justify-between text-[12.5px] text-[#93a1ae]">
              <span>{taxLabel}</span>
              <b className="font-medium tabular-nums text-[#c9d4de]">{formatBs(totalTax)}</b>
            </div>
          )}
          {hasWithholding && (
            <div className="flex justify-between text-[12.5px] text-[#fca5a5]">
              <span>{tp('pos.withholding.rate', { percentage: String(withholdingPercentage) })}</span>
              <b className="font-medium tabular-nums">-{formatBs(withholdingAmount)}</b>
            </div>
          )}
          <div className="mt-1.5 flex items-end justify-between border-t border-dashed border-[#2e3843] pt-2">
            <div>
              <p className="text-[11px] font-semibold tracking-[.6px] text-[#93a1ae] uppercase">{t('pos.cart.totalDue')}</p>
              {collectTotalUsd > 0 && exchangeRate > 0 && (
                <p className="mt-0.5 text-xs tabular-nums text-[#7dd3fc]">
                  {tp('pos.cart.usdRef', { amount: formatUsd(collectTotalUsd), rate: exchangeRate.toFixed(2) })}
                </p>
              )}
            </div>
            <p className="font-heading text-[22px] font-extrabold tracking-tight tabular-nums text-[#e6edf3] lg:text-[26px]">
              {formatBs(collectTotal)}
            </p>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
          {METHODS.map(({ id, labelKey, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMethod(id)}
              className={cn(
                'flex h-11 flex-col items-center justify-center gap-0.5 rounded-[9px] border text-[10px] font-semibold lg:h-[52px] lg:gap-1 lg:text-[11px]',
                method === id
                  ? 'border-[#5eead4] bg-[rgba(94,234,212,.1)] text-[#5eead4] shadow-[inset_0_0_0_1px_#5eead4]'
                  : 'border-[#2e3843] bg-[#1c2229] text-[#a9b6c2]',
              )}
            >
              <Icon className="h-[17px] w-[17px]" aria-hidden />
              {t(labelKey)}
            </button>
          ))}
        </div>

        {method === 'pagoMovil' && (
          <CollectionAccountInstructions method="pagoMovil" compact />
        )}

        {isCashMethod(method) && (
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <label className="rounded-[9px] border border-[#2e3843] bg-[#14181d] px-2.5 py-1.5">
              <span className="text-[10.5px] font-semibold tracking-[.4px] text-[#93a1ae] uppercase">
                {t('pos.payment.amountReceived')}
              </span>
              <Input
                aria-label={t('pos.payment.amountReceived')}
                inputMode="decimal"
                value={received}
                onChange={(e) => {
                  setTender({ key: dueKey, value: e.target.value });
                  setError({ key: '', message: '' });
                }}
                className="mt-0.5 h-7 border-0 bg-transparent px-0 font-heading text-base font-bold tabular-nums text-[#e6edf3] shadow-none focus-visible:ring-0"
              />
            </label>
            <div className="rounded-[9px] border border-[rgba(94,234,212,.4)] bg-[rgba(94,234,212,.06)] px-2.5 py-1.5">
              <p className="text-[10.5px] font-semibold tracking-[.4px] text-[#93a1ae] uppercase">{t('pos.payment.change')}</p>
              <p className="mt-0.5 font-heading text-base font-bold tabular-nums text-[#5eead4]">
                {change == null
                  ? '—'
                  : method === 'cashUsd'
                    ? formatUsd(change)
                    : formatBs(change)}
              </p>
            </div>
          </div>
        )}

        {visibleError && <p className="mt-2 text-xs text-[#fca5a5]">{visibleError}</p>}
        {checkoutDisabled && checkoutDisabledReason && (
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-xs text-[#fca5a5]">{t(checkoutDisabledReason)}</p>
            {onOpenRegister && (
              <button
                type="button"
                onClick={onOpenRegister}
                className="shrink-0 text-xs font-semibold text-[#5eead4] underline-offset-2 hover:underline"
              >
                {t('registerSession.openCaja')}
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={submit}
          disabled={items.length === 0 || checkoutDisabled}
          className="mt-2 flex h-11 w-full items-center justify-between rounded-[11px] bg-[#5eead4] px-4 font-heading text-base font-extrabold text-[#0b1f1c] shadow-[0_6px_22px_rgba(94,234,212,.18)] disabled:opacity-40 lg:mt-2.5 lg:h-[50px]"
        >
          <span className="flex items-center gap-2">
            <Check className="h-[18px] w-[18px]" aria-hidden />
            {t('pos.payment.checkout')}
          </span>
          <span className="tabular-nums">{dueLabel}</span>
          <kbd className="rounded-md bg-[rgba(11,31,28,.14)] px-1.5 py-0.5 text-[11px] font-bold">F9</kbd>
        </button>

        <button
          type="button"
          data-testid="pos-more-methods"
          onClick={onOpenMixedPayment}
          disabled={items.length === 0 || checkoutDisabled}
          className="mt-2 w-full text-center text-[11.5px] font-medium text-[#93a1ae] hover:text-[#e6edf3] disabled:opacity-40"
        >
          {t('pos.payment.moreMethods')}
        </button>
      </div>
    </aside>
  );
});
