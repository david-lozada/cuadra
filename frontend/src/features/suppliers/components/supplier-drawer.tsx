'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, MessageCircle, Receipt, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DirectoryDrawerShell } from '@/features/directory/components/directory-drawer-shell';
import { DirectoryStatusTag } from '@/features/directory/components/directory-status-tag';
import { formatVes } from '@/features/directory/lib/format';
import { companyInitials } from '@/features/directory/lib/identity';
import { whatsappUrl } from '@/features/directory/lib/whatsapp';
import type { PartyBalance } from '@/features/directory/lib/balances';
import type { Supplier } from '@/features/suppliers/models/supplier.model';
import { toSupplierDraft, type SupplierDraft } from '@/features/suppliers/lib/supplier-draft';
import { useI18n } from '@/i18n';

interface SupplierDrawerProps {
  supplier: Supplier | null;
  canEdit: boolean;
  canDelete: boolean;
  saving: boolean;
  error: string;
  balance: PartyBalance | undefined;
  balancesAvailable: boolean;
  onClose: () => void;
  onSave: (draft: SupplierDraft) => void;
  onDelete: () => void;
}

export function SupplierDrawer(props: SupplierDrawerProps) {
  if (!props.supplier) return null;
  return (
    <DirectoryDrawerShell open title={props.supplier.companyName} onClose={props.onClose}>
      <SupplierDrawerBody key={props.supplier.id} {...props} supplier={props.supplier} />
    </DirectoryDrawerShell>
  );
}

function SupplierDrawerBody({
  supplier,
  canEdit,
  canDelete,
  saving,
  error,
  balance,
  balancesAvailable,
  onClose,
  onSave,
  onDelete,
}: SupplierDrawerProps & { supplier: Supplier }) {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<'data' | 'payable'>('data');
  const [draft, setDraft] = useState<SupplierDraft>(() => toSupplierDraft(supplier));
  const original = useMemo(() => toSupplierDraft(supplier), [supplier]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);
  const wa = draft.phoneNumber ? whatsappUrl(draft.phoneNumber, '') : '';

  useEffect(() => {
    setDraft(toSupplierDraft(supplier));
  }, [supplier]);

  return (
    <>
      <div className="flex items-start gap-3 border-b border-border px-5 py-4 pr-14">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-border bg-muted text-sm font-bold text-sky-300">
          {companyInitials(draft.companyName)}
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t('suppliers.drawer.file')}</div>
          <h2 className="truncate font-heading text-[16.5px] font-bold tracking-tight">{draft.companyName}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[11.5px] text-muted-foreground">{draft.taxId || '—'}</span>
            <DirectoryStatusTag tone={draft.available ? 'ok' : 'neu'}>
              {draft.available ? t('directory.active') : t('directory.inactive')}
            </DirectoryStatusTag>
            {draft.taxWithholdingAgent && <DirectoryStatusTag tone="neu">{t('suppliers.field.taxWithholdingAgent')}</DirectoryStatusTag>}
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
        {balancesAvailable && (
          <Button variant="outline" size="sm" asChild>
            <Link href="/accounts-payable">
              <Receipt className="h-3.5 w-3.5" />
              {t('suppliers.drawer.statement')}
            </Link>
          </Button>
        )}
      </div>

      <div className="mt-3 flex gap-5 border-b border-border px-5">
        <button type="button" onClick={() => setTab('data')} className={`border-b-2 py-2.5 text-[12.5px] ${tab === 'data' ? 'border-primary font-semibold text-primary' : 'border-transparent font-medium text-muted-foreground'}`}>
          {t('directory.tab.data')}
        </button>
        {balancesAvailable && (
          <button type="button" onClick={() => setTab('payable')} className={`border-b-2 py-2.5 text-[12.5px] ${tab === 'payable' ? 'border-primary font-semibold text-primary' : 'border-transparent font-medium text-muted-foreground'}`}>
            {t('suppliers.drawer.payable')}
          </button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-3.5">
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        {tab === 'data' && (
          <>
            {balancesAvailable && (
              <div className="rounded-[9px] border border-border bg-background px-3 py-2">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t('suppliers.kpi.payable')}</div>
                <div className={`mt-1 font-heading text-[15px] font-bold tabular-nums ${balance?.balance ? 'text-warning' : 'text-primary'}`}>
                  {formatVes(balance?.balance ?? 0, locale)}
                </div>
              </div>
            )}
            <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
              <span>{t('suppliers.drawer.section')}</span>
              {dirty && <span className="normal-case tracking-normal text-primary">{t('directory.editing')}</span>}
            </div>
            <Field label={t('suppliers.field.companyName')}><Input value={draft.companyName} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, companyName: e.target.value })} /></Field>
            <Field label={t('suppliers.field.businessName')}><Input value={draft.businessName} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, businessName: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label={t('suppliers.field.taxId')}><Input className="font-mono" value={draft.taxId} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, taxId: e.target.value })} /></Field>
              <Field label={t('suppliers.field.phoneNumber')}><Input value={draft.phoneNumber} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, phoneNumber: e.target.value })} /></Field>
            </div>
            <Field label={t('suppliers.field.fiscalAddress')}><Input value={draft.fiscalAddress} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, fiscalAddress: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label={t('suppliers.field.firstName')}><Input value={draft.firstName} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, firstName: e.target.value })} /></Field>
              <Field label={t('suppliers.field.lastName')}><Input value={draft.lastName} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, lastName: e.target.value })} /></Field>
            </div>
            <Field label={t('suppliers.field.email')}><Input type="email" value={draft.email} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></Field>
            <Field label={t('suppliers.field.address')}><Input value={draft.address} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, address: e.target.value })} /></Field>
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">{t('customers.drawer.fiscal')}</div>
            <SwitchRow title={t('suppliers.field.taxWithholdingAgent')} description={t('suppliers.drawer.withholdingHint')} checked={draft.taxWithholdingAgent} disabled={!canEdit} onCheckedChange={(checked) => setDraft({ ...draft, taxWithholdingAgent: checked })} />
            <SwitchRow title={t('suppliers.drawer.available')} description={t('suppliers.drawer.availableHint')} checked={draft.available} disabled={!canEdit} onCheckedChange={(checked) => setDraft({ ...draft, available: checked })} />
          </>
        )}
        {tab === 'payable' && (
          <div className="rounded-[9px] border border-border bg-background p-3 text-sm">
            <div className="text-muted-foreground">{t('suppliers.kpi.payable')}</div>
            <div className="mt-1 font-heading text-lg font-bold tabular-nums">{formatVes(balance?.balance ?? 0, locale)}</div>
            <Button variant="outline" size="sm" className="mt-3" asChild>
              <Link href="/accounts-payable">{t('suppliers.drawer.statement')}</Link>
            </Button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-border bg-background/40 px-5 py-3">
        {canDelete && (
          <Button variant="outline" size="icon" className="text-destructive" onClick={onDelete} aria-label={t('suppliers.delete')}>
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
          <Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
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

function SwitchRow({ title, description, checked, disabled, onCheckedChange }: { title: string; description: string; checked: boolean; disabled?: boolean; onCheckedChange: (checked: boolean) => void }) {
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
