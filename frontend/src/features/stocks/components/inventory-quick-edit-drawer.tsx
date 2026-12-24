'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, Minus, Package, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { Product } from '@/features/products/models/product.model';
import type { Stock } from '@/features/stocks/models/stock.model';
import { KardexPanel } from '@/features/stocks/components/kardex-panel';
import { InventoryStatusTag } from '@/features/stocks/components/inventory-status-tag';
import {
  costVes,
  formatUsd,
  formatVes,
  exclusiveTaxVes,
  priceWithExclusiveTaxVes,
  inventoryStatus,
  marginPercent,
  productMinStock,
  productStock,
  usdReference,
} from '@/features/stocks/lib/inventory-status';
import { useI18n } from '@/i18n';
import { useFormKeyboardNavigation } from '@/hooks/use-form-keyboard-navigation';

type DrawerTab = 'general' | 'stock' | 'history';

export interface QuickEditDraft {
  stock: number;
  minStock: number;
  reason: string;
}

interface InventoryQuickEditDrawerProps {
  product: Product | null;
  stocks: Stock[];
  bcvRate: number;
  canEdit: boolean;
  canAssignBatch?: boolean;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (draft: QuickEditDraft) => void;
}

export function InventoryQuickEditDrawer({
  product,
  stocks,
  bcvRate,
  canEdit,
  canAssignBatch = true,
  saving,
  error,
  onClose,
  onSave,
}: InventoryQuickEditDrawerProps) {
  const { t } = useI18n();
  const drawerRef = useRef<HTMLElement>(null);
  useFormKeyboardNavigation(drawerRef, { enabled: Boolean(product) });

  useEffect(() => {
    if (!product) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  if (!product) return null;

  return (
    <>
      <button
        type="button"
        aria-label={t('common.close')}
        className="fixed inset-0 z-40 bg-black/45 md:bg-black/30"
        onClick={onClose}
      />
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="inventory-drawer-title"
        className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-card shadow-[-24px_0_48px_rgba(0,0,0,0.45)] md:w-[380px]"
      >
        <DrawerBody
          key={product.id}
          product={product}
          stocks={stocks}
          bcvRate={bcvRate}
          canEdit={canEdit}
          canAssignBatch={canAssignBatch}
          saving={saving}
          error={error}
          onClose={onClose}
          onSave={onSave}
        />
      </aside>
    </>
  );
}

function DrawerBody({
  product,
  stocks,
  bcvRate,
  canEdit,
  canAssignBatch = true,
  saving,
  error,
  onClose,
  onSave,
}: InventoryQuickEditDrawerProps & { product: Product }) {
  const { t, tp, locale } = useI18n();
  const [tab, setTab] = useState<DrawerTab>('general');
  const currentStock = productStock(product);
  const [draft, setDraft] = useState<QuickEditDraft>(() => ({
    stock: currentStock,
    minStock: productMinStock(product),
    reason: '',
  }));

  const productStocks = stocks.filter((row) => row.idProduct === product.id);
  const supplier = productStocks.find((row) => row.supplier)?.supplier?.companyName;
  const cost = costVes(product, bcvRate);
  const priceVes = product.price ?? 0;
  const usd = bcvRate > 0 ? priceVes / bcvRate : usdReference(product, bcvRate);
  const margin = marginPercent(priceVes, cost);
  const taxPercent = product.tax?.percentage ?? 0;
  const taxAmount = exclusiveTaxVes(priceVes, taxPercent);
  const totalWithTax = priceWithExclusiveTaxVes(priceVes, taxPercent);
  const stockChanged = draft.stock !== currentStock;
  const canSave = !saving && (!stockChanged || draft.reason.trim().length > 0);

  const statusProduct = useMemo(
    () => ({ ...product, stock: draft.stock, minStock: draft.minStock }),
    [product, draft],
  );

  return (
    <>
      <div className="flex items-start gap-3 border-b border-border px-5 py-3">
        <div className="grid h-11 w-11 place-items-center overflow-hidden rounded-[10px] bg-muted">
          {product.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.image} alt="" className="h-full w-full object-cover" />
          ) : (
            <Package className="h-5 w-5 text-muted-foreground" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t('stocks.quickEdit')}</div>
          <h2 id="inventory-drawer-title" className="truncate font-heading text-base font-bold">
            {product.name}
          </h2>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="font-mono text-[11.5px] text-muted-foreground">{product.code}</span>
            <InventoryStatusTag status={inventoryStatus(statusProduct)} />
          </div>
        </div>
        <Button variant="outline" size="icon-sm" onClick={onClose} aria-label={t('common.close')}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex gap-4 border-b border-border px-5">
        {(['general', 'stock', 'history'] as DrawerTab[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`border-b-2 py-2.5 text-[12.5px] ${
              tab === key ? 'border-primary font-semibold text-primary' : 'border-transparent font-medium text-muted-foreground'
            }`}
          >
            {t(`stocks.drawer.${key}`)}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-5 py-3">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {tab === 'general' && (
          <>
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
              {t('stocks.drawer.readOnlyCatalog')}
            </div>
            <Field label={t('products.field.name')}>
              <Input value={product.name} disabled />
            </Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label={t('products.field.category')}>
                <Input value={product.category?.name ?? t('common.none')} disabled />
              </Field>
              <Field label={t('stocks.field.supplier')}>
                <Input value={supplier ?? t('common.none')} disabled />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label={t('stocks.field.cost')}>
                <Input value={formatVes(cost, locale)} disabled />
              </Field>
              <Field label={t('stocks.field.salePrice')}>
                <Input value={formatVes(priceVes, locale)} disabled />
              </Field>
            </div>
            <div className="rounded-[10px] border border-border bg-background px-3 py-1">
              <CalcRow
                label={
                  bcvRate > 0
                    ? tp('stocks.drawer.usdRefRate', { rate: bcvRate.toFixed(2) })
                    : t('stocks.field.usdRef')
                }
                value={formatUsd(usd, locale)}
              />
              <CalcRow label={t('products.field.margin')} value={`${margin.toFixed(1)}%`} valueClass="text-primary" />
              {taxPercent > 0 && (
                <>
                  <CalcRow
                    label={tp('stocks.drawer.taxToAdd', { percent: String(taxPercent) })}
                    value={formatVes(taxAmount, locale)}
                  />
                  <CalcRow label={t('stocks.drawer.totalWithTax')} value={formatVes(totalWithTax, locale)} />
                </>
              )}
            </div>
            <Button type="button" variant="outline" className="w-full" asChild>
              <Link href={`/products`}>{t('stocks.drawer.editInProducts')}</Link>
            </Button>
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">{t('stocks.drawer.existences')}</div>
            <div className="grid grid-cols-2 gap-2.5">
              <Stepper
                label={t('stocks.field.currentStock')}
                value={draft.stock}
                disabled={!canEdit}
                onChange={(stock) => setDraft({ ...draft, stock })}
              />
              <Stepper
                label={t('stocks.field.minStock')}
                value={draft.minStock}
                disabled={!canEdit}
                onChange={(minStock) => setDraft({ ...draft, minStock })}
              />
            </div>
            <Field label={t('stocks.field.reason')}>
              <Input
                value={draft.reason}
                disabled={!canEdit}
                onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
                placeholder={t('stocks.field.reason')}
              />
            </Field>
          </>
        )}

        {tab === 'stock' && (
          <div className="space-y-2">
            {productStocks.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('stocks.drawer.noLots')}</p>
            ) : (
              productStocks.map((row) => (
                <div key={row.id} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <span>{row.supplier?.companyName ?? t('common.none')}</span>
                    <span className="tabular-nums font-semibold">{row.existence}</span>
                  </div>
                  {canAssignBatch && (
                    <div className="text-xs text-muted-foreground">{row.batch?.code ?? t('stocks.drawer.noBatch')}</div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'history' && <KardexPanel productId={product.id} />}
      </div>

      <div className="flex items-center gap-2 border-t border-border bg-elevated/40 px-5 py-3">
        <span className="text-[11.5px] text-muted-foreground">{t('stocks.drawer.escHint')}</span>
        <Button variant="outline" className="ml-auto" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        {canEdit && (
          <Button data-form-submit="" disabled={!canSave} onClick={() => onSave(draft)}>
            <Check className="h-3.5 w-3.5" />
            {saving ? t('common.saving') : t('stocks.drawer.save')}
          </Button>
        )}
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11.5px] font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function Stepper({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <Field label={label}>
      <div className="flex h-9 items-center rounded-lg border border-border bg-background">
        <button
          type="button"
          className="grid h-full w-9 place-items-center text-muted-foreground"
          disabled={disabled || value <= 0}
          onClick={() => onChange(Math.max(0, value - 1))}
          aria-label={`${label} -`}
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <Input
          className="h-full flex-1 rounded-none border-0 bg-transparent text-center text-sm font-semibold tabular-nums shadow-none focus-visible:ring-0"
          type="number"
          min={0}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
          aria-label={label}
        />
        <button
          type="button"
          className="grid h-full w-9 place-items-center text-muted-foreground"
          disabled={disabled}
          onClick={() => onChange(value + 1)}
          aria-label={`${label} +`}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </Field>
  );
}

function CalcRow({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border/70 py-1.5 text-[12.5px] last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <b className={`font-semibold tabular-nums ${valueClass ?? ''}`}>{value}</b>
    </div>
  );
}
