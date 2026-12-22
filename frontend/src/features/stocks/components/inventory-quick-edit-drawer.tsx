'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Check, Minus, Package, Plus, X } from 'lucide-react';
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

type DrawerTab = 'general' | 'prices' | 'stock' | 'history';

export interface QuickEditDraft {
  name: string;
  idCategory: string;
  stock: number;
  minStock: number;
  costVes: number;
  priceVes: number;
}

interface InventoryQuickEditDrawerProps {
  product: Product | null;
  stocks: Stock[];
  categories: { id: string; name: string }[];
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
  categories,
  bcvRate,
  canEdit,
  canAssignBatch = true,
  saving,
  error,
  onClose,
  onSave,
}: InventoryQuickEditDrawerProps) {
  const { t } = useI18n();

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
        role="dialog"
        aria-modal="true"
        aria-labelledby="inventory-drawer-title"
        className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-card shadow-[-24px_0_48px_rgba(0,0,0,0.45)] md:w-[380px]"
      >
        <DrawerBody
          key={product.id}
          product={product}
          stocks={stocks}
          categories={categories}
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
  categories,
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
  const [draft, setDraft] = useState<QuickEditDraft>(() => ({
    name: product.name,
    idCategory: product.idCategory ?? '',
    stock: productStock(product),
    minStock: productMinStock(product),
    costVes: costVes(product, bcvRate),
    priceVes: product.price ?? 0,
  }));

  const productStocks = stocks.filter((row) => row.idProduct === product.id);
  const supplier = productStocks.find((row) => row.supplier)?.supplier?.companyName;
  const usd = bcvRate > 0 ? draft.priceVes / bcvRate : usdReference({ ...product, price: draft.priceVes }, bcvRate);
  const margin = marginPercent(draft.priceVes, draft.costVes);
  const taxPercent = product.tax?.percentage ?? 0;
  const taxAmount = exclusiveTaxVes(draft.priceVes, taxPercent);
  const totalWithTax = priceWithExclusiveTaxVes(draft.priceVes, taxPercent);

  const statusProduct = useMemo(
    () => ({ ...product, stock: draft.stock, minStock: draft.minStock, price: draft.priceVes }),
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
            {draft.name || product.name}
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
        {(['general', 'prices', 'stock', 'history'] as DrawerTab[]).map((key) => (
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
            <Field label={t('products.field.name')}>
              <Input value={draft.name} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label={t('products.field.category')}>
                <Select
                  value={draft.idCategory || '__none__'}
                  disabled={!canEdit}
                  onValueChange={(v) => setDraft({ ...draft, idCategory: v === '__none__' ? '' : v })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t('common.none')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{t('common.none')}</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t('stocks.field.supplier')}>
                <Input value={supplier ?? t('common.none')} disabled />
              </Field>
            </div>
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
            <PriceFields draft={draft} setDraft={setDraft} canEdit={canEdit} locale={locale} />
            <CalcBlock
              bcvRate={bcvRate}
              usd={usd}
              margin={margin}
              taxPercent={taxPercent}
              taxAmount={taxAmount}
              totalWithTax={totalWithTax}
              locale={locale}
              tp={tp}
              t={t}
            />
          </>
        )}

        {tab === 'prices' && (
          <>
            <PriceFields draft={draft} setDraft={setDraft} canEdit={canEdit} locale={locale} />
            <CalcBlock
              bcvRate={bcvRate}
              usd={usd}
              margin={margin}
              taxPercent={taxPercent}
              taxAmount={taxAmount}
              totalWithTax={totalWithTax}
              locale={locale}
              tp={tp}
              t={t}
            />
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
          <Button disabled={saving || !draft.name.trim()} onClick={() => onSave(draft)}>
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

function PriceFields({
  draft,
  setDraft,
  canEdit,
  locale,
}: {
  draft: QuickEditDraft;
  setDraft: (draft: QuickEditDraft) => void;
  canEdit: boolean;
  locale: string;
}) {
  const { t } = useI18n();
  return (
    <>
      <div className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">{t('stocks.drawer.prices')}</div>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label={t('stocks.field.cost')}>
          <div className="flex h-9 items-center rounded-lg border border-border bg-background px-2.5">
            <span className="mr-1.5 text-muted-foreground">Bs.</span>
            <Input
              className="h-8 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
              type="number"
              min={0}
              step="0.01"
              disabled={!canEdit}
              value={draft.costVes}
              onChange={(e) => setDraft({ ...draft, costVes: Number(e.target.value) || 0 })}
              aria-label={t('stocks.field.cost')}
            />
          </div>
        </Field>
        <Field label={t('stocks.field.salePrice')}>
          <div className="flex h-9 items-center rounded-lg border border-border bg-background px-2.5 focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(94,234,212,0.14)]">
            <span className="mr-1.5 text-muted-foreground">Bs.</span>
            <Input
              className="h-8 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
              type="number"
              min={0}
              step="0.01"
              disabled={!canEdit}
              value={draft.priceVes}
              onChange={(e) => setDraft({ ...draft, priceVes: Number(e.target.value) || 0 })}
              aria-label={t('stocks.field.salePrice')}
            />
          </div>
        </Field>
      </div>
      <p className="sr-only">{formatVes(draft.priceVes, locale)}</p>
    </>
  );
}

function CalcBlock({
  bcvRate,
  usd,
  margin,
  taxPercent,
  taxAmount,
  totalWithTax,
  locale,
  tp,
  t,
}: {
  bcvRate: number;
  usd: number;
  margin: number;
  taxPercent: number;
  taxAmount: number;
  totalWithTax: number;
  locale: string;
  tp: (key: string, params: Record<string, string>) => string;
  t: (key: string) => string;
}) {
  return (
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
          <CalcRow
            label={t('stocks.drawer.totalWithTax')}
            value={formatVes(totalWithTax, locale)}
          />
        </>
      )}
    </div>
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
