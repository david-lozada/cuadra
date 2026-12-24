'use client';

import { useEffect, useRef, type ChangeEvent } from 'react';
import {
  Check,
  Package,
  Paperclip,
  Printer,
  RotateCcw,
  ShoppingCart,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { formatUsd, formatVes } from '@/features/directory/lib/format';
import { useI18n } from '@/i18n';
import { useFormKeyboardNavigation } from '@/hooks/use-form-keyboard-navigation';
import { PurchaseOrderStatus, PURCHASE_ORDER_TRANSITIONS, type PurchaseOrder } from '../models/purchase-order.model';
import {
  applyRateToDetails,
  emptyDetail,
  isDraftEditable,
  usdFromVes,
  type DetailDraft,
  type PurchaseOrderDraft,
} from '../lib/purchase-order-draft';
import {
  asNumber,
  computeOrderTotals,
  formatOrderDateNumeric,
  hasWithholding,
  orderStatus,
  receptionProgress,
  statusBadgeClass,
  totalsFromOrder,
  withholdingPercentage,
} from '../lib/purchase-order-view';

export type DrawerMode = 'create' | 'view' | 'edit' | 'receive';

interface ProductOption {
  id: string;
  name: string;
  code?: string;
  price: number;
  priceUsd?: number;
  taxPercentage?: number;
}

interface PurchaseOrderDrawerProps {
  open: boolean;
  mode: DrawerMode;
  order: PurchaseOrder | null;
  draft: PurchaseOrderDraft;
  suppliers: { id: string; companyName: string; taxId?: string | null }[];
  products: ProductOption[];
  exchangeRateDays: { id: string; date: string; rateBcvUsd?: number | null; rateParalelo?: number | null }[];
  isWithholdingAgent: boolean;
  canEdit: boolean;
  canDelete: boolean;
  saving: boolean;
  uploading: boolean;
  error: string;
  receiveQty: Record<string, number>;
  onDraftChange: (draft: PurchaseOrderDraft) => void;
  onReceiveQty: (qty: Record<string, number>) => void;
  onClose: () => void;
  onSave: () => void;
  onIssue: () => void;
  onStatusChange: (status: PurchaseOrderStatus) => void;
  onStartReceive: () => void;
  onConfirmReceive: () => void;
  onFileUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  onPrint: () => void;
  onDelete: () => void;
  onEdit: () => void;
}

const STATUS_KEY: Record<string, string> = {
  DRAFT: 'purchaseOrders.status.draft',
  ISSUED: 'purchaseOrders.status.issued',
  RECEIVED: 'purchaseOrders.status.received',
  ANNULLED: 'purchaseOrders.status.annulled',
};

export function PurchaseOrderDrawer({
  open,
  mode,
  order,
  draft,
  suppliers,
  products,
  exchangeRateDays,
  isWithholdingAgent,
  canEdit,
  canDelete,
  saving,
  uploading,
  error,
  receiveQty,
  onDraftChange,
  onReceiveQty,
  onClose,
  onSave,
  onIssue,
  onStatusChange,
  onStartReceive,
  onConfirmReceive,
  onFileUpload,
  onPrint,
  onDelete,
  onEdit,
}: PurchaseOrderDrawerProps) {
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
      aria-labelledby="purchase-order-drawer-title"
      className="fixed inset-y-0 right-0 z-50 m-0 ml-auto hidden h-dvh max-h-none w-full max-w-none flex-col overflow-visible border-l border-border bg-card p-0 text-foreground shadow-[-28px_0_56px_rgba(0,0,0,0.5)] backdrop:bg-black/45 open:flex md:w-[470px] md:backdrop:bg-black/30 print:static print:h-auto print:w-full print:border-0 print:shadow-none"
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {open && (
        <DrawerBody
          mode={mode}
          order={order}
          draft={draft}
          suppliers={suppliers}
          products={products}
          exchangeRateDays={exchangeRateDays}
          isWithholdingAgent={isWithholdingAgent}
          canEdit={canEdit}
          canDelete={canDelete}
          saving={saving}
          uploading={uploading}
          error={error}
          receiveQty={receiveQty}
          onDraftChange={onDraftChange}
          onReceiveQty={onReceiveQty}
          onClose={onClose}
          onSave={onSave}
          onIssue={onIssue}
          onStatusChange={onStatusChange}
          onStartReceive={onStartReceive}
          onConfirmReceive={onConfirmReceive}
          onFileUpload={onFileUpload}
          onPrint={onPrint}
          onDelete={onDelete}
          onEdit={onEdit}
        />
      )}
      <span className="sr-only">{t('common.close')}</span>
    </dialog>
  );
}

function DrawerBody({
  mode,
  order,
  draft,
  suppliers,
  products,
  exchangeRateDays,
  isWithholdingAgent,
  canEdit,
  canDelete,
  saving,
  uploading,
  error,
  receiveQty,
  onDraftChange,
  onReceiveQty,
  onClose,
  onSave,
  onIssue,
  onStatusChange,
  onStartReceive,
  onConfirmReceive,
  onFileUpload,
  onPrint,
  onDelete,
  onEdit,
}: Omit<PurchaseOrderDrawerProps, 'open'>) {
  const { t, tp, locale } = useI18n();
  const editing = mode === 'create' || mode === 'edit';
  const receiving = mode === 'receive';
  const status = order ? orderStatus(order) : PurchaseOrderStatus.DRAFT;
  const progress = order ? receptionProgress(order) : { ordered: 0, received: 0, pending: 0, percent: 0 };
  const supplier = suppliers.find((item) => item.id === (order?.idSupplier ?? draft.idSupplier));
  const editable = editing && canEdit && isDraftEditable(order);
  const totals = editing
    ? computeOrderTotals(draft.details, products, draft.applyWithholding && isWithholdingAgent, draft.withholdingPercentage)
    : order
      ? totalsFromOrder(order)
      : computeOrderTotals([], products, false, 75);
  const showWithholding = editing ? draft.applyWithholding && isWithholdingAgent : order ? hasWithholding(order) : false;
  const pct = editing ? draft.withholdingPercentage : order ? withholdingPercentage(order) : 0;
  const transitions = order ? PURCHASE_ORDER_TRANSITIONS[status] ?? [] : [];

  const title = mode === 'create' ? t('purchaseOrders.new') : order?.code || t('purchaseOrders.title');

  const updateDetail = (index: number, patch: Partial<DetailDraft>) => {
    const details = draft.details.map((line, i) => (i === index ? { ...line, ...patch } : line));
    onDraftChange({ ...draft, details });
  };

  const selectProduct = (index: number, idProduct: string) => {
    const product = products.find((item) => item.id === idProduct);
    const quantity = draft.details[index]?.quantity || 1;
    const unitPrice = asNumber(product?.price);
    const unitPriceUsd = product?.priceUsd ?? usdFromVes(unitPrice, draft.exchangeRate);
    updateDetail(index, {
      idProduct,
      unitPrice,
      unitPriceUsd,
      subtotal: quantity * unitPrice,
      subtotalUsd: quantity * unitPriceUsd,
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-start gap-3 border-b border-border px-5 py-4">
        <div className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-lg border border-border bg-muted text-highlight">
          <ShoppingCart className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t('purchaseOrders.drawerLabel')}</div>
          <h2 id="purchase-order-drawer-title" className="font-mono text-[17px] font-bold tracking-tight">
            {title}
          </h2>
          {order && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${statusBadgeClass(status)}`}>
                {t(STATUS_KEY[status])}
              </span>
              {status !== PurchaseOrderStatus.DRAFT && status !== PurchaseOrderStatus.ANNULLED && (
                <span className="inline-flex h-5 items-center rounded-full bg-warning/12 px-2 text-[11px] font-semibold text-warning">
                  {tp('purchaseOrders.receptionBadge', { received: String(progress.received), ordered: String(progress.ordered) })}
                </span>
              )}
              {showWithholding && (
                <span className="inline-flex h-5 items-center rounded-full bg-muted px-2 text-[11px] font-semibold text-muted-foreground">
                  {tp('purchaseOrders.withholdingBadge', { pct: String(pct) })}
                </span>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          className="ml-auto grid h-7 w-7 shrink-0 place-items-center rounded-md border border-border text-muted-foreground"
          onClick={onClose}
          aria-label={t('common.close')}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-5 py-3.5">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {order && <StatusStepper status={status} />}

        {editing ? (
          <EditFields
            draft={draft}
            suppliers={suppliers}
            products={products}
            exchangeRateDays={exchangeRateDays}
            isWithholdingAgent={isWithholdingAgent}
            editable={editable}
            uploading={uploading}
            onDraftChange={onDraftChange}
            onSelectProduct={selectProduct}
            onUpdateDetail={updateDetail}
            onFileUpload={onFileUpload}
          />
        ) : (
          <div className="grid grid-cols-[1.7fr_.85fr_.9fr] gap-2">
            <MetaCard label={t('purchaseOrders.field.supplier')} value={supplier?.companyName ?? order?.supplier?.companyName ?? '—'} hint={supplier?.taxId ?? order?.supplier?.taxId ?? undefined} />
            <MetaCard label={t('purchaseOrders.field.date')} value={formatOrderDateNumeric(order?.date, locale)} />
            <MetaCard
              label={t('purchaseOrders.field.exchangeRate')}
              value={asNumber(order?.exchangeRate) > 0 ? formatVes(asNumber(order?.exchangeRate), locale) : '—'}
            />
          </div>
        )}

        {order && canEdit && !editing && !receiving && (
          <div className="flex flex-wrap gap-1.5">
            {status === PurchaseOrderStatus.ISSUED && progress.pending > 0 && (
              <Button size="sm" className="flex-1" onClick={onStartReceive}>
                <Package className="h-3.5 w-3.5" />
                {t('purchaseOrders.receiveProducts')}
              </Button>
            )}
            {status === PurchaseOrderStatus.DRAFT && (
              <Button size="sm" className="flex-1" onClick={onEdit}>
                {t('purchaseOrders.edit')}
              </Button>
            )}
            {transitions.includes(PurchaseOrderStatus.ISSUED) && (
              <Button size="sm" variant="outline" onClick={onIssue} disabled={saving}>
                {t('purchaseOrders.issue')}
              </Button>
            )}
            {transitions.includes(PurchaseOrderStatus.DRAFT) && (
              <Button size="sm" variant="outline" onClick={() => onStatusChange(PurchaseOrderStatus.DRAFT)} disabled={saving}>
                <RotateCcw className="h-3.5 w-3.5" />
                {t('purchaseOrders.backToDraft')}
              </Button>
            )}
            {transitions.includes(PurchaseOrderStatus.ANNULLED) && (
              <Button size="sm" variant="outline" className="border-destructive/35 bg-destructive/5 text-destructive" onClick={() => onStatusChange(PurchaseOrderStatus.ANNULLED)} disabled={saving}>
                {t('purchaseOrders.annul')}
              </Button>
            )}
          </div>
        )}

        {!editing && order && (
          <>
            <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
              <span>{tp('purchaseOrders.detailsCount', { count: String(order.details?.length ?? 0) })}</span>
              {hasWithholding(order) && (
                <span className="flex items-center gap-1 normal-case tracking-normal text-warning">
                  <Paperclip className="h-3 w-3" />
                  {tp('purchaseOrders.withholdingProofLabel', {
                    pct: String(withholdingPercentage(order)),
                    file: order.withholdingRecords?.[0]?.withholdingProof || t('purchaseOrders.withholdingHint'),
                  })}
                </span>
              )}
            </div>
            <LineItems
              order={order}
              products={products}
              receiving={receiving}
              receiveQty={receiveQty}
              onReceiveQty={onReceiveQty}
              locale={locale}
            />
          </>
        )}

        {(editing ? draft.details.length > 0 : true) && (
          <TotalsBlock totals={totals} showWithholding={showWithholding} pct={pct} locale={locale} />
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-border bg-elevated/40 px-5 py-3 print:hidden">
        {order && (
          <Button variant="outline" size="icon" onClick={onPrint} title={t('purchaseOrders.print')} aria-label={t('purchaseOrders.print')}>
            <Printer className="h-3.5 w-3.5" />
          </Button>
        )}
        {order && canDelete && (
          <Button variant="outline" size="icon" className="border-destructive/35 bg-destructive/5 text-destructive" onClick={onDelete} aria-label={t('common.delete')}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={onClose}>
            {t('common.close')}
          </Button>
          {editing && canEdit && (
            <Button onClick={onSave} disabled={saving || !draft.idSupplier || draft.details.every((line) => !line.idProduct)}>
              {saving ? t('common.saving') : mode === 'create' ? t('purchaseOrders.new') : t('common.save')}
            </Button>
          )}
          {receiving && (
            <Button onClick={onConfirmReceive} disabled={saving || Object.values(receiveQty).every((qty) => qty <= 0)}>
              <Package className="h-3.5 w-3.5" />
              {saving ? t('common.saving') : t('purchaseOrders.receiveConfirm')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusStepper({ status }: { status: PurchaseOrderStatus }) {
  const { t } = useI18n();
  const steps = [
    { key: PurchaseOrderStatus.DRAFT, label: t('purchaseOrders.status.draft') },
    { key: PurchaseOrderStatus.ISSUED, label: t('purchaseOrders.status.issued') },
    { key: PurchaseOrderStatus.RECEIVED, label: t('purchaseOrders.status.received') },
  ];
  const currentIndex = status === PurchaseOrderStatus.ANNULLED ? -1 : steps.findIndex((step) => step.key === status);
  return (
    <div className="flex items-center py-0.5">
      {steps.map((step, index) => {
        const done = currentIndex > index || status === PurchaseOrderStatus.RECEIVED;
        const current = currentIndex === index && status !== PurchaseOrderStatus.RECEIVED;
        return (
          <div key={step.key} className="flex min-w-0 flex-1 items-center last:flex-none">
            <span className={`flex items-center gap-1.5 whitespace-nowrap text-[11.5px] font-medium ${done ? 'text-foreground/80' : current ? 'font-semibold text-highlight' : 'text-muted-foreground'}`}>
              <i
                className={`grid h-[18px] w-[18px] place-items-center rounded-full border text-[10px] font-bold not-italic ${
                  done
                    ? 'border-primary bg-primary text-primary-foreground'
                    : current
                      ? 'border-highlight bg-highlight/12 text-highlight'
                      : 'border-muted-foreground/40'
                }`}
              >
                {done ? <Check className="h-2.5 w-2.5" /> : index + 1}
              </i>
              {step.label}
            </span>
            {index < steps.length - 1 && <span className={`mx-2 h-[1.5px] flex-1 ${done ? 'bg-primary' : 'bg-border'}`} />}
          </div>
        );
      })}
    </div>
  );
}

function MetaCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-background px-2.5 py-2">
      <div className="text-[10.5px] font-medium text-muted-foreground">{label}</div>
      <div className="mt-0.5 truncate text-xs font-semibold">{value}</div>
      {hint && <div className="truncate font-mono text-[10.5px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

function EditFields({
  draft,
  suppliers,
  products,
  exchangeRateDays,
  isWithholdingAgent,
  editable,
  uploading,
  onDraftChange,
  onSelectProduct,
  onUpdateDetail,
  onFileUpload,
}: {
  draft: PurchaseOrderDraft;
  suppliers: { id: string; companyName: string; taxId?: string | null }[];
  products: ProductOption[];
  exchangeRateDays: { id: string; date: string; rateBcvUsd?: number | null; rateParalelo?: number | null }[];
  isWithholdingAgent: boolean;
  editable: boolean;
  uploading: boolean;
  onDraftChange: (draft: PurchaseOrderDraft) => void;
  onSelectProduct: (index: number, idProduct: string) => void;
  onUpdateDetail: (index: number, patch: Partial<DetailDraft>) => void;
  onFileUpload: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const { t, locale } = useI18n();
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label>{t('purchaseOrders.field.supplier')}</Label>
        <SearchableSelect
          value={draft.idSupplier}
          onChange={(value) => onDraftChange({ ...draft, idSupplier: value ?? '' })}
          placeholder={t('purchaseOrders.field.supplier')}
          emptyText={t('common.noResults')}
          searchFn={async (term) => {
            const q = term.toLowerCase();
            if (!q) return suppliers;
            return suppliers.filter((item) => `${item.companyName} ${item.taxId ?? ''}`.toLowerCase().includes(q));
          }}
          renderItem={(item) => item.companyName}
          getKey={(item) => item.id}
          allowClear={false}
          selectedLabel={suppliers.find((item) => item.id === draft.idSupplier)?.companyName}
          disabled={!editable}
        />
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          <Label>{t('purchaseOrders.field.date')}</Label>
          <Input type="date" value={draft.date} onChange={(e) => onDraftChange({ ...draft, date: e.target.value })} disabled={!editable} />
        </div>
        <div className="space-y-1.5">
          <Label>{t('purchaseOrders.field.exchangeRate')}</Label>
          <div className="flex items-center justify-end gap-2 pb-1">
            <span className="text-[11px] text-muted-foreground">{t('purchaseOrders.manualRate')}</span>
            <Switch checked={draft.manualRate} onCheckedChange={(value) => onDraftChange({ ...draft, manualRate: value })} disabled={!editable} />
          </div>
          {draft.manualRate ? (
            <Input
              type="number"
              step="0.01"
              value={draft.exchangeRate || ''}
              onChange={(e) => {
                const rate = Number(e.target.value);
                onDraftChange({ ...draft, exchangeRate: rate, details: applyRateToDetails(draft.details, rate), manualRate: true });
              }}
              disabled={!editable}
            />
          ) : (
            <Select
              value={draft.exchangeRateDayId ?? ''}
              onValueChange={(value) => {
                const day = exchangeRateDays.find((item) => item.id === value);
                const rate = asNumber(day?.rateBcvUsd ?? day?.rateParalelo);
                onDraftChange({
                  ...draft,
                  exchangeRateDayId: value,
                  exchangeRate: rate,
                  manualRate: false,
                  details: applyRateToDetails(draft.details, rate),
                });
              }}
              disabled={!editable}
            >
              <SelectTrigger>
                <SelectValue placeholder={t('exchangeRates.selectRate')} />
              </SelectTrigger>
              <SelectContent>
                {exchangeRateDays.map((day) => (
                  <SelectItem key={day.id} value={day.id}>
                    {formatOrderDateNumeric(day.date, locale)} — Bs. {asNumber(day.rateBcvUsd ?? day.rateParalelo).toFixed(2)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {isWithholdingAgent && (
        <div className="space-y-2 rounded-lg border border-border bg-background p-3">
          <div className="flex items-center justify-between">
            <Label>{t('purchaseOrders.applyWithholding')}</Label>
            <Switch
              checked={draft.applyWithholding}
              onCheckedChange={(value) => onDraftChange({ ...draft, applyWithholding: value })}
              disabled={!editable}
            />
          </div>
          {draft.applyWithholding && (
            <>
              <Select
                value={String(draft.withholdingPercentage)}
                onValueChange={(value) => onDraftChange({ ...draft, withholdingPercentage: Number(value) })}
                disabled={!editable}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="75">{t('purchaseOrders.withholding75')}</SelectItem>
                  <SelectItem value="100">{t('purchaseOrders.withholding100')}</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" asChild disabled={uploading || !editable}>
                  <label className="cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? t('common.uploading') : t('common.upload')}
                    <input type="file" accept="image/*,.pdf" className="hidden" onChange={onFileUpload} disabled={!editable} />
                  </label>
                </Button>
                {draft.withholdingProof && <span className="truncate text-xs text-muted-foreground">{draft.withholdingProof}</span>}
              </div>
            </>
          )}
        </div>
      )}

      <div className="flex items-center justify-between">
        <Label className="font-semibold">{t('purchaseOrders.details')}</Label>
        {editable && (
          <Button variant="outline" size="sm" onClick={() => onDraftChange({ ...draft, details: [...draft.details, emptyDetail()] })}>
            {t('purchaseOrders.addDetail')}
          </Button>
        )}
      </div>
      {draft.details.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">{t('purchaseOrders.noDetails')}</p>
      ) : (
        <div className="space-y-2">
          {draft.details.map((line, index) => (
            <div key={line.key} className="space-y-2 rounded-lg border border-border p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{t('purchaseOrders.field.product')}</span>
                {editable && (
                  <button
                    type="button"
                    className="text-destructive"
                    onClick={() => onDraftChange({ ...draft, details: draft.details.filter((_, i) => i !== index) })}
                    aria-label={t('common.delete')}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <SearchableSelect
                value={line.idProduct}
                onChange={(value) => onSelectProduct(index, value ?? '')}
                placeholder={t('purchaseOrders.field.product')}
                emptyText={t('common.noResults')}
                searchFn={async (term) => {
                  const q = term.toLowerCase();
                  if (!q) return products;
                  return products.filter((item) => item.name.toLowerCase().includes(q));
                }}
                renderItem={(item) => item.name}
                getKey={(item) => item.id}
                allowClear={false}
                selectedLabel={products.find((item) => item.id === line.idProduct)?.name}
                disabled={!editable}
              />
              <div className="grid grid-cols-3 gap-2">
                <Input
                  type="number"
                  min={1}
                  value={line.quantity || ''}
                  onChange={(e) => {
                    const quantity = Number(e.target.value);
                    onUpdateDetail(index, { quantity, subtotal: quantity * line.unitPrice, subtotalUsd: quantity * line.unitPriceUsd });
                  }}
                  disabled={!editable}
                  aria-label={t('purchaseOrders.field.quantity')}
                />
                <Input
                  type="number"
                  step="0.01"
                  value={line.unitPriceUsd || ''}
                  onChange={(e) => {
                    const unitPriceUsd = Number(e.target.value);
                    const unitPrice = draft.exchangeRate > 0 ? unitPriceUsd * draft.exchangeRate : line.unitPrice;
                    onUpdateDetail(index, {
                      unitPriceUsd,
                      unitPrice,
                      subtotal: line.quantity * unitPrice,
                      subtotalUsd: line.quantity * unitPriceUsd,
                    });
                  }}
                  disabled={!editable}
                  aria-label={t('purchaseOrders.field.unitPriceUsd')}
                />
                <Input
                  type="number"
                  step="0.01"
                  value={line.unitPrice || ''}
                  onChange={(e) => {
                    const unitPrice = Number(e.target.value);
                    const unitPriceUsd = draft.exchangeRate > 0 ? usdFromVes(unitPrice, draft.exchangeRate) : line.unitPriceUsd;
                    onUpdateDetail(index, {
                      unitPrice,
                      unitPriceUsd,
                      subtotal: line.quantity * unitPrice,
                      subtotalUsd: line.quantity * unitPriceUsd,
                    });
                  }}
                  disabled={!editable}
                  aria-label={t('purchaseOrders.field.unitPrice')}
                />
              </div>
              <Input
                value={line.observation}
                onChange={(e) => onUpdateDetail(index, { observation: e.target.value })}
                placeholder={t('purchaseOrders.field.observation')}
                disabled={!editable}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function LineItems({
  order,
  products,
  receiving,
  receiveQty,
  onReceiveQty,
  locale,
}: {
  order: PurchaseOrder;
  products: ProductOption[];
  receiving: boolean;
  receiveQty: Record<string, number>;
  onReceiveQty: (qty: Record<string, number>) => void;
  locale: string;
}) {
  const { t } = useI18n();
  return (
    <div>
      <div className="grid grid-cols-[1fr_44px_60px_72px_92px] gap-1.5 border-b border-border pb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        <span>{t('purchaseOrders.field.product')}</span>
        <span className="text-right">{t('purchaseOrders.ordered')}</span>
        <span className="text-right">{t('purchaseOrders.receivedLabel')}</span>
        <span className="text-right">{t('purchaseOrders.unitPriceShort')}</span>
        <span className="text-right">{t('purchaseOrders.field.subtotal')}</span>
      </div>
      {(order.details ?? []).map((line) => {
        const product = products.find((item) => item.id === (line.product?.id ?? line.idProduct));
        const tax = asNumber(line.product?.taxPercentage ?? line.product?.tax?.percentage ?? product?.taxPercentage);
        const pending = Math.max(0, asNumber(line.quantity) - asNumber(line.receivedQuantity));
        return (
          <div key={line.id} className="border-b border-border/70 py-1.5">
            <div className="grid grid-cols-[1fr_44px_60px_72px_92px] items-center gap-1.5">
              <div className="min-w-0">
                <div className="truncate text-[12.5px] font-semibold">{line.product?.name ?? product?.name ?? '—'}</div>
                <div className="mt-px truncate font-mono text-[10.5px] text-muted-foreground">
                  {line.product?.code ?? product?.code ?? ''}
                  {tax > 0 ? ` · IVA ${tax}%` : ` · ${t('purchaseOrders.exempt')}`}
                </div>
              </div>
              <div className="text-right tabular-nums">{asNumber(line.quantity)}</div>
              <div className="text-right">
                <span className={`tabular-nums font-semibold ${pending > 0 ? 'text-warning' : 'text-primary'}`}>{asNumber(line.receivedQuantity)}</span>
                <span className="tabular-nums text-muted-foreground">/{asNumber(line.quantity)}</span>
              </div>
              <div className="whitespace-nowrap text-right tabular-nums text-muted-foreground">{formatUsd(asNumber(line.unitPriceUsd), locale)}</div>
              <div className="text-right">
                <div className="font-semibold tabular-nums">{formatUsd(asNumber(line.subtotalUsd), locale)}</div>
                <div className="text-[10.5px] tabular-nums text-muted-foreground">{formatVes(asNumber(line.subtotal), locale)}</div>
              </div>
            </div>
            {receiving && pending > 0 && (
              <div className="mt-1.5 flex items-center justify-end gap-2">
                <span className="text-[11px] text-muted-foreground">{t('purchaseOrders.receiveNow')}</span>
                <Input
                  type="number"
                  min={0}
                  max={pending}
                  className="h-7 w-16 text-xs"
                  value={receiveQty[line.id] ?? 0}
                  onChange={(e) =>
                    onReceiveQty({
                      ...receiveQty,
                      [line.id]: Math.min(Math.max(0, Number(e.target.value) || 0), pending),
                    })
                  }
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function TotalsBlock({
  totals,
  showWithholding,
  pct,
  locale,
}: {
  totals: ReturnType<typeof computeOrderTotals>;
  showWithholding: boolean;
  pct: number;
  locale: string;
}) {
  const { t, tp } = useI18n();
  return (
    <div className="rounded-lg border border-border bg-background px-3 py-1">
      <TotalRow label={t('purchaseOrders.baseAmount')} ves={totals.baseAmount} usd={totals.baseAmountUsd} locale={locale} />
      <TotalRow label={t('purchaseOrders.ivaAmount')} ves={totals.ivaAmount} usd={totals.ivaAmountUsd} locale={locale} />
      {showWithholding && (
        <TotalRow
          label={tp('purchaseOrders.withholdingPct', { pct: String(pct) })}
          ves={-totals.withholdingAmount}
          usd={-totals.withholdingAmountUsd}
          locale={locale}
          danger
        />
      )}
      <div className="flex items-center justify-between py-2 text-[12.5px]">
        <span className="font-semibold">{showWithholding ? t('purchaseOrders.totalToPay') : t('purchaseOrders.field.amountShort')}</span>
        <b className="tabular-nums text-sm text-primary">
          {formatVes(showWithholding ? totals.totalToPay : totals.amount, locale)}{' '}
          <span className="text-xs font-medium text-muted-foreground">| {formatUsd(showWithholding ? totals.totalToPayUsd : totals.amountUsd, locale)}</span>
        </b>
      </div>
    </div>
  );
}

function TotalRow({
  label,
  ves,
  usd,
  locale,
  danger,
}: {
  label: string;
  ves: number;
  usd: number;
  locale: string;
  danger?: boolean;
}) {
  return (
    <div className={`flex items-center justify-between border-b border-border/70 py-1.5 text-[12.5px] ${danger ? 'text-destructive' : 'text-muted-foreground'}`}>
      <span>{label}</span>
      <b className={`tabular-nums font-semibold ${danger ? 'text-destructive' : 'text-foreground'}`}>
        {formatVes(ves, locale)} <span className="font-normal text-muted-foreground">| {formatUsd(usd, locale)}</span>
      </b>
    </div>
  );
}
