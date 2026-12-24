'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, Package, Pencil, Trash2, X } from 'lucide-react';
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
import { ProductDrawerGeneralFields } from '@/features/products/components/product-drawer-general-fields';
import type { Product } from '@/features/products/models/product.model';
import { KardexPanel } from '@/features/stocks/components/kardex-panel';
import {
  computePvpUsd,
  computePvpVes,
  formatUsd,
  formatVes,
  exclusiveTaxAmount,
  priceWithExclusiveTax,
  isLowStock,
  productStock,
} from '@/features/products/lib/product-catalog';
import {
  draftFromProduct,
  emptyProductDraft,
  type ProductDraft,
} from '@/features/products/lib/product-draft';
import { brandService } from '@/features/brands/services/brand.service';
import { productService } from '@/features/products/services/product.service';
import { labelProductFromProduct, type LabelProduct } from '@/features/products/lib/barcode-label';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { useI18n } from '@/i18n';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { useFormKeyboardNavigation } from '@/hooks/use-form-keyboard-navigation';

type DrawerTab = 'general' | 'prices' | 'stock' | 'history';

export type { ProductDraft };

interface ProductFormDrawerProps {
  open: boolean;
  product: Product | null;
  categories: { id: string; name: string }[];
  brands: { id: string; name: string }[];
  taxes: { id: string; name: string; percentage: number }[];
  suppliers: { id: string; name: string }[];
  batches: { id: string; code: string }[];
  bcvRate: number;
  canEdit: boolean;
  canDelete: boolean;
  canAssignBatch: boolean;
  activeCompanyName?: string;
  showCompanyHint?: boolean;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (draft: ProductDraft) => void;
  onDelete?: () => void;
  onBrandCreated: (brand: { id: string; name: string }) => void;
  onPrintLabel?: (product: LabelProduct) => void;
}

export function ProductFormDrawer({
  open,
  product,
  categories,
  brands,
  taxes,
  suppliers,
  batches,
  bcvRate,
  canEdit,
  canDelete,
  canAssignBatch,
  activeCompanyName,
  showCompanyHint,
  saving,
  error,
  onClose,
  onSave,
  onDelete,
  onBrandCreated,
  onPrintLabel,
}: ProductFormDrawerProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  useFormKeyboardNavigation(dialogRef, { enabled: open });

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    if (open && !node.open) {
      if (typeof node.showModal === 'function') node.showModal();
      else node.setAttribute('open', '');
    }
    if (!open && node.open) {
      if (typeof node.close === 'function') node.close();
      else node.removeAttribute('open');
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="product-drawer-title"
      className="fixed inset-y-0 right-0 z-50 m-0 ml-auto hidden h-dvh max-h-none w-full max-w-none flex-col overflow-visible border-l border-border bg-card p-0 text-foreground shadow-[-28px_0_56px_rgba(0,0,0,0.5)] backdrop:bg-black/45 open:flex md:w-[420px] md:backdrop:bg-black/30"
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {open && (
        <DrawerBody
          key={product?.id ?? 'new'}
          product={product}
          categories={categories}
          brands={brands}
          taxes={taxes}
          suppliers={suppliers}
          batches={batches}
          bcvRate={bcvRate}
          canEdit={canEdit}
          canDelete={canDelete}
          canAssignBatch={canAssignBatch}
          activeCompanyName={activeCompanyName}
          showCompanyHint={showCompanyHint}
          saving={saving}
          error={error}
          onClose={onClose}
          onSave={onSave}
          onDelete={onDelete}
          onBrandCreated={onBrandCreated}
          onPrintLabel={onPrintLabel}
        />
      )}
      <span className="sr-only">{t('common.close')}</span>
    </dialog>
  );
}

function DrawerBody({
  product,
  categories,
  brands,
  taxes,
  suppliers,
  batches,
  bcvRate,
  canEdit,
  canDelete,
  canAssignBatch,
  activeCompanyName,
  showCompanyHint,
  saving,
  error,
  onClose,
  onSave,
  onDelete,
  onBrandCreated,
  onPrintLabel,
}: Omit<ProductFormDrawerProps, 'open'> & { product: Product | null }) {
  const { t, tp, locale } = useI18n();
  const canCreateBrand = usePlanLevel('negocio');
  const [tab, setTab] = useState<DrawerTab>('general');
  const [draft, setDraft] = useState<ProductDraft>(() => (product ? draftFromProduct(product) : emptyProductDraft()));
  const [newBrandName, setNewBrandName] = useState('');
  const [showNewBrand, setShowNewBrand] = useState(false);
  const [brandError, setBrandError] = useState('');
  const [generatingCode, setGeneratingCode] = useState(false);

  const computedPvpUsd = computePvpUsd(draft.baseCost, draft.margin);
  const displayPvpUsd = draft.pvpOverride ? draft.dollarPrice : computedPvpUsd;
  const displayPvpVes = computePvpVes(displayPvpUsd, bcvRate) ?? (product?.price ?? 0);
  const profitUsd = displayPvpUsd - draft.baseCost;
  const profitVes = computePvpVes(profitUsd, bcvRate) ?? 0;
  const selectedTax = taxes.find((tax) => tax.id === draft.idTax);
  const taxPercent = selectedTax?.percentage ?? product?.tax?.percentage ?? 0;
  const taxVes = exclusiveTaxAmount(displayPvpVes, taxPercent);
  const totalWithTaxVes = priceWithExclusiveTax(displayPvpVes, taxPercent);
  const stock = product ? productStock(product) : 0;
  const low = product ? isLowStock({ ...product, minStock: draft.minStock, stock }) : false;

  const title = draft.name.trim() || (product ? product.name : t('products.new'));

  const rateLabel = useMemo(
    () =>
      bcvRate > 0
        ? bcvRate.toLocaleString(locale === 'en' ? 'en-US' : 'es-VE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })
        : '—',
    [bcvRate, locale],
  );

  const setCost = (baseCost: number) => {
    const pvp = computePvpUsd(baseCost, draft.margin);
    setDraft({
      ...draft,
      baseCost,
      dollarPrice: draft.pvpOverride ? draft.dollarPrice : pvp,
    });
  };

  const setMargin = (margin: number) => {
    const pvp = computePvpUsd(draft.baseCost, margin);
    setDraft({
      ...draft,
      margin,
      dollarPrice: draft.pvpOverride ? draft.dollarPrice : pvp,
    });
  };

  const toggleOverride = () => {
    if (draft.pvpOverride) {
      setDraft({ ...draft, pvpOverride: false, dollarPrice: computedPvpUsd });
      return;
    }
    setDraft({ ...draft, pvpOverride: true, dollarPrice: displayPvpUsd });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canEdit || saving) return;
    onSave({ ...draft, dollarPrice: displayPvpUsd });
  };

  const generateCode = async () => {
    if (!canEdit || generatingCode) return;
    setGeneratingCode(true);
    try {
      const generated = await productService.generateBarcode();
      setDraft((current) => ({ ...current, code: generated.code }));
    } catch (err) {
      userFacingApiError(err, t('products.error.generateCode'));
    } finally {
      setGeneratingCode(false);
    }
  };

  const printCurrentLabel = () => {
    if (!draft.code.trim() || !onPrintLabel) return;
    if (product) {
      onPrintLabel({
        ...labelProductFromProduct(product),
        code: draft.code.trim(),
        name: draft.name.trim() || product.name,
        price: displayPvpVes,
        dollarPrice: displayPvpUsd,
      });
      return;
    }
    onPrintLabel({
      id: 'draft',
      code: draft.code.trim(),
      name: draft.name.trim() || t('products.new'),
      price: displayPvpVes,
      dollarPrice: displayPvpUsd,
      baseCost: draft.baseCost,
      margin: draft.margin,
    });
  };

  const createBrand = async () => {
    if (!newBrandName.trim()) return;
    setBrandError('');
    try {
      const brand = await brandService.create({ name: newBrandName.trim() });
      onBrandCreated({ id: brand.id, name: brand.name });
      setDraft({ ...draft, idBrand: brand.id });
      setNewBrandName('');
      setShowNewBrand(false);
    } catch {
      setBrandError(t('products.error.save'));
    }
  };

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit}>
      <div className="flex items-start gap-3 border-b border-border px-5 py-4">
        <div className="grid h-[42px] w-[42px] place-items-center overflow-hidden rounded-[10px] bg-muted text-primary">
          {draft.image ? (
            <span
              aria-hidden="true"
              className="h-full w-full bg-cover bg-center"
              style={{ backgroundImage: `url(${JSON.stringify(draft.image)})` }}
            />
          ) : (
            <Package className="h-5 w-5" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {product ? t('products.edit') : t('products.new')}
          </div>
          <h2 id="product-drawer-title" className="truncate font-heading text-[16.5px] font-bold tracking-tight">
            {title}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {draft.code && <span className="font-mono text-[11.5px] text-muted-foreground">{draft.code}</span>}
            {low && (
              <span className="inline-flex h-5 items-center rounded-full bg-warning/12 px-2 text-[11px] font-semibold text-warning">
                {t('products.status.low')}
              </span>
            )}
            <span
              className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${
                draft.available ? 'bg-primary/12 text-primary' : 'bg-muted text-muted-foreground'
              }`}
            >
              {draft.available ? t('products.status.active') : t('products.status.inactive')}
            </span>
          </div>
        </div>
        <Button type="button" variant="outline" size="icon-sm" onClick={onClose} aria-label={t('common.close')}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex gap-5 border-b border-border px-5">
        {(['general', 'prices', 'stock', 'history'] as DrawerTab[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`border-b-2 py-2.5 text-[12.5px] ${
              tab === key ? 'border-primary font-semibold text-primary' : 'border-transparent font-medium text-muted-foreground'
            }`}
          >
            {t(`products.drawer.${key}`)}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-3.5">
        {(error || brandError) && (
          <Alert variant="destructive">
            <AlertDescription>{error || brandError}</AlertDescription>
          </Alert>
        )}

        {tab === 'general' && (
          <ProductDrawerGeneralFields
            draft={draft}
            canEdit={canEdit}
            categories={categories}
            brands={brands}
            taxes={taxes}
            canCreateBrand={canCreateBrand}
            showNewBrand={showNewBrand}
            newBrandName={newBrandName}
            onDraft={setDraft}
            onShowNewBrand={setShowNewBrand}
            onNewBrandName={setNewBrandName}
            onCreateBrand={() => void createBrand()}
            generatingCode={generatingCode}
            onGenerateCode={() => void generateCode()}
            onPrintLabel={onPrintLabel ? printCurrentLabel : undefined}
          />
        )}

        {tab === 'prices' && (
          <PriceSection
            draft={draft}
            canEdit={canEdit}
            displayPvpUsd={displayPvpUsd}
            displayPvpVes={displayPvpVes}
            profitUsd={profitUsd}
            profitVes={profitVes}
            taxPercent={taxPercent}
            taxVes={taxVes}
            totalWithTaxVes={totalWithTaxVes}
            rateLabel={rateLabel}
            locale={locale}
            onCost={setCost}
            onMargin={setMargin}
            onToggleOverride={toggleOverride}
            onDollarPrice={(dollarPrice) => setDraft({ ...draft, dollarPrice, pvpOverride: true })}
          />
        )}

        {tab === 'general' && (
          <PriceSection
            draft={draft}
            canEdit={canEdit}
            displayPvpUsd={displayPvpUsd}
            displayPvpVes={displayPvpVes}
            profitUsd={profitUsd}
            profitVes={profitVes}
            taxPercent={taxPercent}
            taxVes={taxVes}
            totalWithTaxVes={totalWithTaxVes}
            rateLabel={rateLabel}
            locale={locale}
            onCost={setCost}
            onMargin={setMargin}
            onToggleOverride={toggleOverride}
            onDollarPrice={(dollarPrice) => setDraft({ ...draft, dollarPrice, pvpOverride: true })}
          />
        )}

        {(tab === 'general' || tab === 'stock') && (
          <>
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">{t('products.drawer.stock')}</div>
            {product ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Field label={t('products.field.stock')}>
                  <Input className="tabular-nums" value={`${stock} ${t('products.unit')}`} disabled />
                </Field>
                <Field label={t('products.field.minStock')}>
                  <Input
                    className="tabular-nums"
                    type="number"
                    min={0}
                    name="minStock"
                    value={draft.minStock}
                    disabled={!canEdit}
                    onChange={(e) => setDraft({ ...draft, minStock: Math.max(0, Number(e.target.value) || 0) })}
                  />
                </Field>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label={t('products.field.initialStock')}>
                    <Input
                      className="tabular-nums"
                      type="number"
                      min={0}
                      name="initialStock"
                      data-testid="product-initial-stock"
                      value={draft.initialStock}
                      disabled={!canEdit}
                      onChange={(e) =>
                        setDraft({ ...draft, initialStock: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                      }
                    />
                  </Field>
                  <Field label={t('products.field.minStock')}>
                    <Input
                      className="tabular-nums"
                      type="number"
                      min={0}
                      name="minStock"
                      value={draft.minStock}
                      disabled={!canEdit}
                      onChange={(e) => setDraft({ ...draft, minStock: Math.max(0, Number(e.target.value) || 0) })}
                    />
                  </Field>
                </div>
                {showCompanyHint && activeCompanyName && (
                  <p className="text-[11.5px] text-muted-foreground">
                    {tp('products.drawer.initialStockCompany', { company: activeCompanyName })}
                  </p>
                )}
                <div className={`grid gap-2.5 ${canAssignBatch ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  <Field label={t('products.field.initialSupplier')}>
                    <Select
                      value={draft.initialSupplierId || '__none__'}
                      disabled={!canEdit}
                      onValueChange={(v) => setDraft({ ...draft, initialSupplierId: v === '__none__' ? '' : v })}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t('common.none')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">{t('common.none')}</SelectItem>
                        {suppliers.map((supplier) => (
                          <SelectItem key={supplier.id} value={supplier.id}>
                            {supplier.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  {canAssignBatch && (
                    <Field label={t('products.field.initialBatch')}>
                      <Select
                        value={draft.initialBatchId || '__none__'}
                        disabled={!canEdit}
                        onValueChange={(v) => setDraft({ ...draft, initialBatchId: v === '__none__' ? '' : v })}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder={t('common.none')} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">{t('common.none')}</SelectItem>
                          {batches.map((batch) => (
                            <SelectItem key={batch.id} value={batch.id}>
                              {batch.code}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  )}
                </div>
              </div>
            )}
            {product && (
              <Button type="button" variant="outline" className="w-full" asChild>
                <Link href={`/stocks?productId=${product.id}`}>{t('products.field.adjustInInventory')}</Link>
              </Button>
            )}
          </>
        )}

        {tab === 'history' &&
          (product ? (
            <KardexPanel productId={product.id} />
          ) : (
            <p className="text-sm text-muted-foreground">{t('products.drawer.historyEmpty')}</p>
          ))}
      </div>

      <div className="flex items-center gap-2 border-t border-border bg-elevated/40 px-5 py-3">
        {product && canDelete && onDelete && (
          <Button type="button" variant="destructive" size="icon-sm" onClick={onDelete} aria-label={t('products.delete')}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
        <span className="text-[11.5px] text-muted-foreground">{t('products.drawer.escHint')}</span>
        <Button type="button" variant="outline" className="ml-auto" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        {canEdit && (
          <Button type="submit" disabled={saving || !draft.code.trim() || !draft.name.trim()}>
            <Check className="h-3.5 w-3.5" />
            {saving ? t('common.saving') : product ? t('products.drawer.save') : t('common.save')}
          </Button>
        )}
      </div>
    </form>
  );
}

function PriceSection({
  draft,
  canEdit,
  displayPvpUsd,
  displayPvpVes,
  profitUsd,
  profitVes,
  taxPercent,
  taxVes,
  totalWithTaxVes,
  rateLabel,
  locale,
  onCost,
  onMargin,
  onToggleOverride,
  onDollarPrice,
}: {
  draft: ProductDraft;
  canEdit: boolean;
  displayPvpUsd: number;
  displayPvpVes: number;
  profitUsd: number;
  profitVes: number;
  taxPercent: number;
  taxVes: number;
  totalWithTaxVes: number;
  rateLabel: string;
  locale: string;
  onCost: (value: number) => void;
  onMargin: (value: number) => void;
  onToggleOverride: () => void;
  onDollarPrice: (value: number) => void;
}) {
  const { t, tp } = useI18n();
  return (
    <>
      <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
        <span>{t('products.drawer.priceMargin')}</span>
        <span className="font-medium normal-case tracking-normal">{tp('products.drawer.bcvRate', { rate: rateLabel })}</span>
      </div>
      <div className="flex flex-col gap-2.5 rounded-[10px] border border-border bg-background p-3">
        <div className="grid grid-cols-3 gap-2.5">
          <Field label={t('products.field.baseCostShort')}>
            <div className="flex h-9 items-center rounded-lg border border-border bg-card px-2.5">
              <span className="mr-1.5 text-muted-foreground">$</span>
              <Input
                className="h-8 border-0 bg-transparent px-0 tabular-nums shadow-none focus-visible:ring-0"
                type="number"
                min={0}
                step="0.01"
                name="baseCost"
                disabled={!canEdit}
                value={draft.baseCost}
                onChange={(e) => onCost(Number(e.target.value) || 0)}
              />
            </div>
          </Field>
          <Field label={t('products.field.marginShort')}>
            <div className="flex h-9 items-center rounded-lg border border-border bg-card px-2.5 focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(94,234,212,0.14)]">
              <Input
                className="h-8 border-0 bg-transparent px-0 tabular-nums shadow-none focus-visible:ring-0"
                type="number"
                min={0}
                step="0.1"
                name="margin"
                disabled={!canEdit}
                value={draft.margin}
                onChange={(e) => onMargin(Number(e.target.value) || 0)}
              />
              <span className="text-[11.5px] text-muted-foreground">%</span>
            </div>
          </Field>
          <Field label={draft.pvpOverride ? t('products.field.pvpUsd') : t('products.field.pvpCalculated')}>
            <div className="flex h-9 items-center rounded-lg border border-border bg-card px-2.5">
              <Input
                className="h-8 border-0 bg-transparent px-0 tabular-nums shadow-none focus-visible:ring-0"
                type="number"
                min={0}
                step="0.01"
                name="price"
                disabled={!canEdit || !draft.pvpOverride}
                value={Number(displayPvpUsd.toFixed(2))}
                onChange={(e) => onDollarPrice(Number(e.target.value) || 0)}
              />
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                title={t('products.field.pvpOverride')}
                onClick={onToggleOverride}
                disabled={!canEdit}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          </Field>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          {t('products.drawer.autoCalc')}
          <span className="h-px flex-1 bg-border" />
        </div>
        <div className="rounded-[10px] border border-border bg-card px-3 py-1">
          <CalcRow label={t('products.drawer.pvpVes')} value={formatVes(displayPvpVes, locale)} />
          <CalcRow
            label={t('products.drawer.profit')}
            value={`${formatUsd(profitUsd, locale)} · ${formatVes(profitVes, locale)}`}
            valueClass="text-primary"
          />
          {taxPercent > 0 && (
            <>
              <CalcRow label={tp('products.drawer.taxToAdd', { percent: String(taxPercent) })} value={formatVes(taxVes, locale)} />
              <CalcRow label={t('products.drawer.totalWithTax')} value={formatVes(totalWithTaxVes, locale)} />
            </>
          )}
        </div>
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

function CalcRow({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border/70 py-1.5 text-[12.5px] last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <b className={`font-semibold tabular-nums ${valueClass ?? ''}`}>{value}</b>
    </div>
  );
}
