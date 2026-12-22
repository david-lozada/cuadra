'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, MessageCircle, Receipt, ShoppingCart, Trash2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ProofLink } from '@/components/ui/proof-link';
import { DirectoryDrawerShell } from '@/features/directory/components/directory-drawer-shell';
import { DirectoryStatusTag } from '@/features/directory/components/directory-status-tag';
import { formatDate, formatUsd, formatVes } from '@/features/directory/lib/format';
import { customerDisplayName, isBusinessTaxId, personInitials } from '@/features/directory/lib/identity';
import { whatsappUrl } from '@/features/directory/lib/whatsapp';
import { useCustomerActivity } from '@/features/directory/hooks/use-customer-activity';
import type { PartyBalance } from '@/features/directory/lib/balances';
import type { Customer } from '@/features/customers/models/customer.model';
import { toCustomerDraft, type CustomerDraft } from '@/features/customers/lib/customer-draft';
import { useI18n } from '@/i18n';
import apiClient from '@/lib/api/api-client';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';

interface CustomerDrawerProps {
  customer: Customer | null;
  canEdit: boolean;
  canDelete: boolean;
  saving: boolean;
  error: string;
  balance: PartyBalance | undefined;
  balancesAvailable: boolean;
  bcvRate: number;
  onClose: () => void;
  onSave: (draft: CustomerDraft) => void;
  onDelete: () => void;
}

export function CustomerDrawer({
  customer,
  canEdit,
  canDelete,
  saving,
  error,
  balance,
  balancesAvailable,
  bcvRate,
  onClose,
  onSave,
  onDelete,
}: CustomerDrawerProps) {
  if (!customer) return null;
  return (
    <DirectoryDrawerShell open title={customerDisplayName(customer.firstName, customer.lastName)} onClose={onClose}>
      <CustomerDrawerBody
        key={customer.id}
        customer={customer}
        canEdit={canEdit}
        canDelete={canDelete}
        saving={saving}
        error={error}
        balance={balance}
        balancesAvailable={balancesAvailable}
        bcvRate={bcvRate}
        onClose={onClose}
        onSave={onSave}
        onDelete={onDelete}
      />
    </DirectoryDrawerShell>
  );
}

function CustomerDrawerBody({
  customer,
  canEdit,
  canDelete,
  saving,
  error,
  balance,
  balancesAvailable,
  bcvRate,
  onClose,
  onSave,
  onDelete,
}: CustomerDrawerProps & { customer: Customer }) {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<'data' | 'activity' | 'receivable'>('data');
  const [draft, setDraft] = useState<CustomerDraft>(() => toCustomerDraft(customer));
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const activity = useCustomerActivity(customer.id);
  const original = useMemo(() => toCustomerDraft(customer), [customer]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);
  const name = customerDisplayName(draft.firstName, draft.lastName);
  const business = isBusinessTaxId(draft.idCardNumber);
  const wa = draft.phoneNumber ? whatsappUrl(draft.phoneNumber, '') : '';

  useEffect(() => {
    setDraft(toCustomerDraft(customer));
  }, [customer]);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await apiClient.post('/uploads/proof', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setDraft((current) => ({ ...current, withholdingProof: res.data.data.filename }));
    } catch (err) {
      setUploadError(userFacingApiError(err, t('customers.error.upload')));
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <div className="flex items-start gap-3 border-b border-border px-5 py-4 pr-14">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border bg-muted text-sm font-bold text-primary">
          {personInitials(draft.firstName, draft.lastName)}
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t('customers.drawer.file')}</div>
          <h2 className="truncate font-heading text-[16.5px] font-bold tracking-tight">{name}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[11.5px] text-muted-foreground">{draft.idCardNumber}</span>
            <DirectoryStatusTag tone={draft.available ? 'ok' : 'neu'}>
              {draft.available ? t('directory.active') : t('directory.inactive')}
            </DirectoryStatusTag>
            <DirectoryStatusTag tone="neu">{business ? t('customers.filter.companies') : t('customers.filter.people')}</DirectoryStatusTag>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 px-5 pt-3">
        {wa ? (
          <Button variant="outline" size="sm" asChild>
            <a href={wa} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-3.5 w-3.5 text-primary" />
              {t('directory.whatsapp')}
            </a>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            <MessageCircle className="h-3.5 w-3.5" />
            {t('directory.whatsapp')}
          </Button>
        )}
        <Button variant="outline" size="sm" asChild>
          <Link href="/pos">
            <ShoppingCart className="h-3.5 w-3.5" />
            {t('customers.drawer.newSale')}
          </Link>
        </Button>
        {balancesAvailable && (
          <Button variant="outline" size="sm" asChild>
            <Link href="/accounts-receivable">
              <Receipt className="h-3.5 w-3.5" />
              {t('customers.drawer.statement')}
            </Link>
          </Button>
        )}
      </div>

      <div className="mt-3 flex gap-5 border-b border-border px-5">
        {([
          ['data', t('directory.tab.data')],
          ['activity', t('directory.tab.activity')],
          ...(balancesAvailable ? [['receivable', t('customers.drawer.receivable')] as const] : []),
        ] as Array<[typeof tab, string]>).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`border-b-2 py-2.5 text-[12.5px] ${
              tab === key ? 'border-primary font-semibold text-primary' : 'border-transparent font-medium text-muted-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-3.5">
        {(error || uploadError) && (
          <Alert variant="destructive">
            <AlertDescription>{error || uploadError}</AlertDescription>
          </Alert>
        )}

        {tab === 'data' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-[9px] border border-border bg-background px-3 py-2">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t('customers.drawer.purchases90')}</div>
                <div className="mt-1 font-heading text-[15px] font-bold tabular-nums">
                  {activity.isError || activity.isLoading ? '—' : formatVes(activity.data?.total ?? 0, locale)}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {activity.data && bcvRate > 0
                    ? `≈ ${formatUsd(activity.data.total / bcvRate, locale)} · ${activity.data.count} ${t('customers.drawer.sales')}`
                    : activity.data
                      ? `${activity.data.count} ${t('customers.drawer.sales')}`
                      : t('directory.unavailable')}
                </div>
              </div>
              <div className="rounded-[9px] border border-border bg-background px-3 py-2">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t('customers.kpi.receivable')}</div>
                <div className={`mt-1 font-heading text-[15px] font-bold tabular-nums ${balance?.balance ? 'text-warning' : 'text-primary'}`}>
                  {balancesAvailable ? formatVes(balance?.balance ?? 0, locale) : '—'}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {balancesAvailable
                    ? balance?.count
                      ? t('customers.drawer.openAccounts')
                      : t('customers.drawer.noBalance')
                    : t('directory.unavailable')}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
              <span>{t('customers.drawer.section')}</span>
              {dirty && <span className="normal-case tracking-normal text-primary">{t('directory.editing')}</span>}
            </div>

            <div className="grid grid-cols-[150px_1fr] gap-2.5">
              <Field label={t('customers.field.idCardNumber')}>
                <Input className="font-mono" value={draft.idCardNumber} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, idCardNumber: e.target.value })} />
              </Field>
              <Field label={t('customers.field.phoneNumber')}>
                <Input value={draft.phoneNumber} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, phoneNumber: e.target.value })} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label={t('customers.field.firstName')}>
                <Input value={draft.firstName} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, firstName: e.target.value })} />
              </Field>
              <Field label={t('customers.field.lastName')}>
                <Input value={draft.lastName} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, lastName: e.target.value })} />
              </Field>
            </div>
            <Field label={t('customers.field.email')}>
              <Input type="email" value={draft.email} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            </Field>
            <Field label={t('customers.field.address')}>
              <Input value={draft.address} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
            </Field>

            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">{t('customers.drawer.fiscal')}</div>
            <SwitchRow
              title={t('customers.field.isWithholdingAgent')}
              description={t('customers.drawer.withholdingHint')}
              checked={draft.isWithholdingAgent}
              disabled={!canEdit}
              onCheckedChange={(checked) => setDraft({ ...draft, isWithholdingAgent: checked })}
            />
            {draft.isWithholdingAgent && (
              <div className="space-y-2 rounded-[9px] border border-border bg-background p-3">
                <Field label={t('customers.field.withholdingPercentage')}>
                  <Select
                    value={String(draft.withholdingPercentage)}
                    disabled={!canEdit}
                    onValueChange={(value) => setDraft({ ...draft, withholdingPercentage: Number(value) })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="75">75%</SelectItem>
                      <SelectItem value="100">100%</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label={t('customers.field.withholdingProof')}>
                  {draft.withholdingProof ? (
                    <div className="flex items-center gap-2 text-sm">
                      <ProofLink path={draft.withholdingProof} className="truncate">{draft.withholdingProof}</ProofLink>
                      {canEdit && (
                        <Button variant="ghost" size="icon" onClick={() => setDraft({ ...draft, withholdingProof: '' })} aria-label={t('common.delete')}>
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Button variant="outline" size="sm" disabled={!canEdit || uploading} className="relative">
                      {uploading ? t('common.saving') : (
                        <>
                          <Upload className="mr-2 h-4 w-4" />
                          {t('customers.field.withholdingProof')}
                        </>
                      )}
                      <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="absolute inset-0 cursor-pointer opacity-0" onChange={handleUpload} />
                    </Button>
                  )}
                </Field>
              </div>
            )}
            <SwitchRow
              title={t('customers.drawer.available')}
              description={t('customers.drawer.availableHint')}
              checked={draft.available}
              disabled={!canEdit}
              onCheckedChange={(checked) => setDraft({ ...draft, available: checked })}
            />
          </>
        )}

        {tab === 'activity' && (
          <div className="space-y-1">
            {activity.isLoading && <p className="text-sm text-muted-foreground">{t('common.loading')}</p>}
            {activity.isError && <p className="text-sm text-muted-foreground">{t('directory.unavailable')}</p>}
            {activity.data?.items.length === 0 && <p className="text-sm text-muted-foreground">{t('customers.drawer.noActivity')}</p>}
            {activity.data?.items.map((sale) => (
              <div key={sale.id} className="flex items-center justify-between border-b border-border/70 py-2 text-[12.5px]">
                <div>
                  <div className="font-medium">{sale.code ?? sale.id.slice(0, 8)}</div>
                  <div className="text-[11px] text-muted-foreground">{formatDate(sale.date, locale)}</div>
                </div>
                <span className="tabular-nums font-semibold">{formatVes(sale.amount, locale)}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'receivable' && (
          <div className="rounded-[9px] border border-border bg-background p-3 text-sm">
            <div className="text-muted-foreground">{t('customers.kpi.receivable')}</div>
            <div className="mt-1 font-heading text-lg font-bold tabular-nums">{formatVes(balance?.balance ?? 0, locale)}</div>
            <Button variant="outline" size="sm" className="mt-3" asChild>
              <Link href="/accounts-receivable">{t('customers.drawer.statement')}</Link>
            </Button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-border bg-background/40 px-5 py-3">
        {canDelete && (
          <Button variant="outline" size="icon" className="text-destructive" onClick={onDelete} aria-label={t('customers.delete')}>
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
        {dirty && (
          <span className="flex items-center gap-1.5 text-[11.5px] text-warning whitespace-nowrap">
            <span className="h-1.5 w-1.5 rounded-full bg-warning" />
            {t('directory.unsaved')}
          </span>
        )}
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={() => { setDraft(original); onClose(); }}>{t('common.cancel')}</Button>
          {canEdit && (
            <Button disabled={!dirty || saving} onClick={() => onSave(draft)}>
              <Check className="h-3.5 w-3.5" />
              {saving ? t('common.saving') : t('directory.saveChanges')}
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11.5px] font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function SwitchRow({
  title,
  description,
  checked,
  disabled,
  onCheckedChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[9px] border border-border bg-background px-3 py-2.5">
      <div>
        <div className="text-[12.5px] font-semibold">{title}</div>
        <div className="mt-0.5 text-[11.5px] text-muted-foreground">{description}</div>
      </div>
      <Switch checked={checked} disabled={disabled} onCheckedChange={onCheckedChange} />
    </div>
  );
}
