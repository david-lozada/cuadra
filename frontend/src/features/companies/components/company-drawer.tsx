'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Globe, MessageCircle, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DirectoryDrawerShell } from '@/features/directory/components/directory-drawer-shell';
import { DirectoryStatusTag } from '@/features/directory/components/directory-status-tag';
import { companyInitials } from '@/features/directory/lib/identity';
import { whatsappUrl } from '@/features/directory/lib/whatsapp';
import type { Company } from '@/features/companies/models/company.model';
import { toCompanyDraft, type CompanyDraft } from '@/features/companies/lib/company-draft';
import { useI18n } from '@/i18n';

interface CompanyDrawerProps {
  company: Company | null;
  canEdit: boolean;
  canDelete: boolean;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (draft: CompanyDraft) => void;
  onDelete: () => void;
}

export function CompanyDrawer(props: CompanyDrawerProps) {
  if (!props.company) return null;
  return (
    <DirectoryDrawerShell open title={props.company.name} onClose={props.onClose}>
      <CompanyDrawerBody key={props.company.id} {...props} company={props.company} />
    </DirectoryDrawerShell>
  );
}

function CompanyDrawerBody({ company, canEdit, canDelete, saving, error, onClose, onSave, onDelete }: CompanyDrawerProps & { company: Company }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<CompanyDraft>(() => toCompanyDraft(company));
  const original = useMemo(() => toCompanyDraft(company), [company]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);
  const wa = draft.phoneNumber ? whatsappUrl(draft.phoneNumber, '') : '';

  useEffect(() => {
    setDraft(toCompanyDraft(company));
  }, [company]);

  return (
    <>
      <div className="flex items-start gap-3 border-b border-border px-5 py-4 pr-14">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-border bg-muted text-sm font-bold text-sky-300">
          {companyInitials(draft.name)}
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t('companies.drawer.file')}</div>
          <h2 className="truncate font-heading text-[16.5px] font-bold tracking-tight">{draft.name}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[11.5px] text-muted-foreground">{draft.taxId}</span>
            {draft.isWithholdingAgent && (
              <DirectoryStatusTag tone="neu">{`${t('companies.field.isWithholdingAgent')} ${draft.withholdingPercentage}%`}</DirectoryStatusTag>
            )}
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
        {draft.website && (
          <Button variant="outline" size="sm" asChild>
            <a href={draft.website.startsWith('http') ? draft.website : `https://${draft.website}`} target="_blank" rel="noopener noreferrer">
              <Globe className="h-3.5 w-3.5" />
              {t('companies.field.website')}
            </a>
          </Button>
        )}
      </div>

      <div className="mt-3 flex gap-5 border-b border-border px-5">
        <span className="border-b-2 border-primary py-2.5 text-[12.5px] font-semibold text-primary">{t('directory.tab.data')}</span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-3.5">
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
          <span>{t('companies.drawer.section')}</span>
          {dirty && <span className="normal-case tracking-normal text-primary">{t('directory.editing')}</span>}
        </div>
        <Field label={t('companies.field.name')}><Input value={draft.name} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label={t('companies.field.taxId')}><Input className="font-mono" value={draft.taxId} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, taxId: e.target.value })} /></Field>
          <Field label={t('companies.field.phoneNumber')}><Input value={draft.phoneNumber} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, phoneNumber: e.target.value })} /></Field>
        </div>
        <Field label={t('companies.field.email')}><Input type="email" value={draft.email} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></Field>
        <Field label={t('companies.field.address')}><Input value={draft.address} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, address: e.target.value })} /></Field>
        <Field label={t('companies.field.website')}><Input value={draft.website} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, website: e.target.value })} /></Field>
        <div className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">{t('customers.drawer.fiscal')}</div>
        <div className="flex items-center justify-between gap-3 rounded-[9px] border border-border bg-background px-3 py-2.5">
          <div>
            <div className="text-[12.5px] font-semibold">{t('companies.field.isWithholdingAgent')}</div>
            <div className="mt-0.5 text-[11.5px] text-muted-foreground">{t('companies.drawer.withholdingHint')}</div>
          </div>
          <Switch checked={draft.isWithholdingAgent} disabled={!canEdit} onCheckedChange={(checked) => setDraft({ ...draft, isWithholdingAgent: checked })} />
        </div>
        {draft.isWithholdingAgent && (
          <Field label={t('companies.field.withholdingPercentage')}>
            <Select value={String(draft.withholdingPercentage)} disabled={!canEdit} onValueChange={(value) => setDraft({ ...draft, withholdingPercentage: Number(value) })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="75">75%</SelectItem>
                <SelectItem value="100">100%</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-border bg-background/40 px-5 py-3">
        {canDelete && (
          <Button variant="outline" size="icon" className="text-destructive" onClick={onDelete} aria-label={t('companies.delete')}>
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
