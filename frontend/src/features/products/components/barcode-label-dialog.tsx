'use client';

import { useEffect, useMemo, useReducer, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { BarcodeSvg } from '@/features/products/components/barcode-svg';
import { downloadPng, downloadSvg } from '@/features/products/lib/barcode-export';
import {
  clampLabelCopies,
  expandLabelJobs,
  formatLabelPrice,
  paperFormatSize,
  totalLabelCount,
  type LabelCopyMap,
  type LabelPaperFormat,
  type LabelPriceMode,
  type LabelProduct,
} from '@/features/products/lib/barcode-label';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';

interface BarcodeLabelDialogProps {
  open: boolean;
  products: LabelProduct[];
  bcvRate: number;
  onClose: () => void;
}

interface LabelDialogState {
  format: LabelPaperFormat;
  showName: boolean;
  showCode: boolean;
  priceMode: LabelPriceMode;
  copies: LabelCopyMap;
  applyAll: string;
}

type LabelDialogAction =
  | { type: 'format'; value: LabelPaperFormat }
  | { type: 'showName'; value: boolean }
  | { type: 'showCode'; value: boolean }
  | { type: 'priceMode'; value: LabelPriceMode }
  | { type: 'copy'; id: string; value: number }
  | { type: 'applyAllInput'; value: string }
  | { type: 'applyAll'; products: LabelProduct[] };

function initialCopies(products: LabelProduct[]): LabelCopyMap {
  const copies: LabelCopyMap = {};
  for (const product of products) copies[product.id] = 1;
  return copies;
}

function createInitialState(products: LabelProduct[]): LabelDialogState {
  return {
    format: 'thermal-50x25',
    showName: true,
    showCode: true,
    priceMode: 'both',
    copies: initialCopies(products),
    applyAll: '1',
  };
}

function labelDialogReducer(state: LabelDialogState, action: LabelDialogAction): LabelDialogState {
  switch (action.type) {
    case 'format':
      return { ...state, format: action.value };
    case 'showName':
      return { ...state, showName: action.value };
    case 'showCode':
      return { ...state, showCode: action.value };
    case 'priceMode':
      return { ...state, priceMode: action.value };
    case 'copy':
      return { ...state, copies: { ...state.copies, [action.id]: clampLabelCopies(action.value) } };
    case 'applyAllInput':
      return { ...state, applyAll: action.value };
    case 'applyAll': {
      const count = clampLabelCopies(Number(state.applyAll));
      const copies: LabelCopyMap = {};
      for (const product of action.products) copies[product.id] = count;
      return { ...state, copies, applyAll: String(count) };
    }
    default:
      return state;
  }
}

function printBarcodeLabels() {
  document.body.classList.add('printing-barcode-labels');
  const cleanup = () => {
    document.body.classList.remove('printing-barcode-labels');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
}

export function BarcodeLabelDialog({ open, products, bcvRate, onClose }: BarcodeLabelDialogProps) {
  if (!open) return null;
  return (
    <BarcodeLabelDialogBody
      key={products.map((product) => product.id).join('|')}
      products={products}
      bcvRate={bcvRate}
      onClose={onClose}
    />
  );
}

function BarcodeLabelDialogBody({
  products,
  bcvRate,
  onClose,
}: Omit<BarcodeLabelDialogProps, 'open'>) {
  const { t, tp, locale } = useI18n();
  const previewRef = useRef<HTMLDivElement>(null);
  const [state, dispatch] = useReducer(labelDialogReducer, products, createInitialState);
  const { format, showName, showCode, priceMode, copies, applyAll } = state;

  useEffect(() => {
    const style = document.createElement('style');
    style.id = 'barcode-label-page-style';
    style.textContent =
      format === 'sheet-3x8'
        ? '@media print { @page { size: A4; margin: 8mm; } }'
        : format === 'thermal-58x40'
          ? '@media print { @page { size: 58mm 40mm; margin: 0; } }'
          : '@media print { @page { size: 50mm 25mm; margin: 0; } }';
    document.head.appendChild(style);
    return () => {
      style.remove();
    };
  }, [format]);

  const jobs = useMemo(() => expandLabelJobs(products, copies), [products, copies]);
  const total = totalLabelCount(products, copies);
  const size = paperFormatSize(format);
  const singleProduct = products.length === 1;

  const exportTarget = () => previewRef.current?.querySelector('svg');

  const handleDownloadSvg = () => {
    const svg = exportTarget();
    if (!svg) return;
    downloadSvg(svg, `${products[0]?.code || 'etiqueta'}.svg`);
  };

  const handleDownloadPng = async () => {
    const svg = exportTarget();
    if (!svg) return;
    try {
      await downloadPng(svg, `${products[0]?.code || 'etiqueta'}.png`);
    } catch {
      sileo.error({ description: t('products.labels.error.export') });
    }
  };

  const stickerProps = {
    format,
    showName,
    showCode,
    priceMode,
    locale,
    bcvRate,
    size,
    unencodableLabel: t('products.labels.unencodable'),
  };

  return (
    <>
      <Dialog open onOpenChange={(next) => !next && onClose()}>
        <DialogContent
          className="barcode-label-dialog max-h-[90dvh] overflow-y-auto sm:max-w-3xl"
          data-testid="barcode-label-dialog"
        >
          <DialogHeader>
            <DialogTitle>{t('products.labels.title')}</DialogTitle>
            <DialogDescription>{t('products.labels.subtitle')}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 md:grid-cols-[minmax(0,240px)_1fr]">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>{t('products.labels.paperFormat')}</Label>
                <Select
                  value={format}
                  onValueChange={(value) => dispatch({ type: 'format', value: value as LabelPaperFormat })}
                >
                  <SelectTrigger className="w-full" aria-label={t('products.labels.paperFormat')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="thermal-50x25">{t('products.labels.format.thermal50')}</SelectItem>
                    <SelectItem value="thermal-58x40">{t('products.labels.format.thermal58')}</SelectItem>
                    <SelectItem value="sheet-3x8">{t('products.labels.format.sheet')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-[9px] border border-border bg-background px-3 py-2">
                <Label htmlFor="label-show-name">{t('products.labels.showName')}</Label>
                <Switch
                  id="label-show-name"
                  checked={showName}
                  onCheckedChange={(value) => dispatch({ type: 'showName', value })}
                />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-[9px] border border-border bg-background px-3 py-2">
                <Label htmlFor="label-show-code">{t('products.labels.showCode')}</Label>
                <Switch
                  id="label-show-code"
                  checked={showCode}
                  onCheckedChange={(value) => dispatch({ type: 'showCode', value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label>{t('products.labels.price')}</Label>
                <Select
                  value={priceMode}
                  onValueChange={(value) => dispatch({ type: 'priceMode', value: value as LabelPriceMode })}
                >
                  <SelectTrigger className="w-full" aria-label={t('products.labels.price')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="usd">{t('products.labels.priceUsd')}</SelectItem>
                    <SelectItem value="ves">{t('products.labels.priceVes')}</SelectItem>
                    <SelectItem value="both">{t('products.labels.priceBoth')}</SelectItem>
                    <SelectItem value="none">{t('products.labels.priceNone')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {products.length > 1 && (
                <div className="space-y-1.5">
                  <Label htmlFor="label-apply-all">{t('products.labels.applyAll')}</Label>
                  <div className="flex gap-2">
                    <Input
                      id="label-apply-all"
                      className="tabular-nums"
                      type="number"
                      min={1}
                      max={100}
                      value={applyAll}
                      onChange={(e) => dispatch({ type: 'applyAllInput', value: e.target.value })}
                    />
                    <Button type="button" variant="outline" onClick={() => dispatch({ type: 'applyAll', products })}>
                      {t('products.labels.apply')}
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-[11.5px] font-medium text-muted-foreground">{t('products.labels.copies')}</div>
                {products.map((product) => (
                  <div key={product.id} className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-medium">{product.name}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">{product.code}</div>
                    </div>
                    <Input
                      className="w-16 tabular-nums"
                      type="number"
                      min={1}
                      max={100}
                      aria-label={tp('products.labels.copiesFor', { name: product.name })}
                      value={copies[product.id] ?? 1}
                      onChange={(e) => dispatch({ type: 'copy', id: product.id, value: Number(e.target.value) })}
                    />
                  </div>
                ))}
              </div>

              <p className="text-[12px] text-muted-foreground" data-testid="barcode-label-total">
                {tp('products.labels.total', { count: String(total) })}
              </p>
            </div>

            <div className="rounded-[10px] border border-border bg-muted/30 p-3">
              <div className="mb-2 text-[11.5px] font-medium text-muted-foreground">{t('products.labels.preview')}</div>
              <div
                ref={previewRef}
                className={`flex flex-wrap gap-2 ${format === 'sheet-3x8' ? 'rounded-md border border-dashed border-border/80 p-2' : ''}`}
                data-testid="barcode-label-preview"
              >
                {jobs.slice(0, 12).map((job) => (
                  <LabelSticker key={job.key} product={job.product} compact={format === 'thermal-50x25'} {...stickerProps} />
                ))}
              </div>
              {jobs.length > 12 && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {tp('products.labels.previewMore', { count: String(jobs.length - 12) })}
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {singleProduct && (
                <>
                  <Button type="button" variant="outline" onClick={handleDownloadSvg}>
                    <Download className="h-3.5 w-3.5" />
                    {t('products.labels.downloadSvg')}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => void handleDownloadPng()}>
                    <Download className="h-3.5 w-3.5" />
                    {t('products.labels.downloadPng')}
                  </Button>
                </>
              )}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                {t('common.close')}
              </Button>
              <Button type="button" onClick={printBarcodeLabels} disabled={jobs.length === 0}>
                <Printer className="h-3.5 w-3.5" />
                {t('products.labels.print')}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {typeof document !== 'undefined' &&
        createPortal(
          <div id="barcode-labels-print" className={`barcode-print-root barcode-print-${format}`} aria-hidden="true">
            {jobs.map((job) => (
              <LabelSticker
                key={`print-${job.key}`}
                product={job.product}
                compact={format === 'thermal-50x25'}
                {...stickerProps}
              />
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}

function LabelSticker({
  product,
  compact,
  format,
  showName,
  showCode,
  priceMode,
  locale,
  bcvRate,
  size,
  unencodableLabel,
}: {
  product: LabelProduct;
  compact: boolean;
  format: LabelPaperFormat;
  showName: boolean;
  showCode: boolean;
  priceMode: LabelPriceMode;
  locale: string;
  bcvRate: number;
  size: { widthMm: number; heightMm: number };
  unencodableLabel: string;
}) {
  const price = formatLabelPrice(product, priceMode, locale, bcvRate);
  return (
    <article
      className={`barcode-sticker flex flex-col items-center justify-center overflow-hidden bg-white text-black ${
        format === 'sheet-3x8' ? 'barcode-sticker-sheet' : ''
      }`}
      style={{
        width: `${size.widthMm}mm`,
        height: `${size.heightMm}mm`,
        padding: compact ? '1.2mm' : '2mm',
      }}
    >
      {showName && (
        <p
          className="barcode-sticker-name line-clamp-2 w-full text-center text-[8px] font-semibold leading-tight"
          data-testid="barcode-sticker-name"
        >
          {product.name}
        </p>
      )}
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
        <BarcodeSvg
          value={product.code}
          displayValue={showCode}
          height={format === 'thermal-50x25' ? 28 : 36}
          fallbackLabel={unencodableLabel}
          className="max-h-full"
        />
      </div>
      {price && <p className="mt-0.5 text-center text-[8px] font-bold tabular-nums leading-none">{price}</p>}
    </article>
  );
}
