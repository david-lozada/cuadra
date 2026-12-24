'use client';

import { useMemo, useState } from 'react';
import { Building2, Download, Globe, MessageCircle, Phone, Plus, Search, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { SlideForm } from '@/components/ui/slide-form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useCompanies } from '@/features/companies/hooks/use-companies';
import { Company, CreateCompanyRequest } from '@/features/companies/models/company.model';
import { CompanyDrawer } from '@/features/companies/components/company-drawer';
import { toCompanyUpdate, type CompanyDraft } from '@/features/companies/lib/company-draft';
import { DirectoryKpiStrip } from '@/features/directory/components/directory-kpi-strip';
import { DirectoryFilterChip } from '@/features/directory/components/directory-filter-chip';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';
import { SearchShortcutHint } from '@/components/ui/search-shortcut-hint';
import { DirectoryStatusTag } from '@/features/directory/components/directory-status-tag';
import { DirectoryPagination } from '@/features/directory/components/directory-pagination';
import { companyInitials, isMobilePhone } from '@/features/directory/lib/identity';
import { dash } from '@/features/directory/lib/format';
import { exportDirectoryCsv } from '@/features/directory/lib/export-csv';
import { whatsappUrl } from '@/features/directory/lib/whatsapp';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';

type CompanyFilter = 'all' | 'withholding' | 'website';
type CompanySort = 'name' | 'id';

const PAGE_SIZE = 13;
const EMPTY_FORM: CreateCompanyRequest = {
  taxId: '',
  name: '',
  address: '',
  phoneNumber: '',
  email: '',
  website: '',
  isWithholdingAgent: false,
  withholdingPercentage: 75,
};

export default function CompaniesPage() {
  const { items: companies, isLoading, create, update, remove } = useCompanies();
  const { t, tp } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canEdit = hasMinLevel(effectiveRoleSlug, 60);
  const canCreate = hasMinLevel(effectiveRoleSlug, 80);
  const canDelete = hasMinLevel(effectiveRoleSlug, 80);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CompanyFilter>('all');
  const [sort, setSort] = useState<CompanySort>('name');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [formData, setFormData] = useState<CreateCompanyRequest>(EMPTY_FORM);
  const [selected, setSelected] = useState<Company | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Company | null>(null);
  const [error, setError] = useState('');
  const [drawerError, setDrawerError] = useState('');

  const withholdingCount = companies.filter((row) => row.isWithholdingAgent).length;
  const websiteCount = companies.filter((row) => Boolean(row.website)).length;

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const rows = companies.filter((row) => {
      const haystack = `${row.name} ${row.taxId} ${row.phoneNumber} ${row.email} ${row.website ?? ''}`.toLowerCase();
      if (needle && !haystack.includes(needle)) return false;
      if (filter === 'withholding') return Boolean(row.isWithholdingAgent);
      if (filter === 'website') return Boolean(row.website);
      return true;
    });
    return [...rows].sort((a, b) => (sort === 'id' ? a.taxId.localeCompare(b.taxId, 'es') : a.name.localeCompare(b.name, 'es')));
  }, [companies, search, filter, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const selectedLive = selected ? companies.find((row) => row.id === selected.id) ?? selected : null;

  const handleCreate = () => {
    setError('');
    setFormOpen(false);
    create.mutate(formData, {
      onSuccess: () => sileo.success({ description: t('companies.created') }),
      onError: (err) => {
        setError(userFacingApiError(err, t('companies.error.save')));
        setFormOpen(true);
      },
    });
  };

  const handleSave = (draft: CompanyDraft) => {
    if (!selectedLive) return;
    setDrawerError('');
    update.mutate(
      { id: selectedLive.id, data: toCompanyUpdate(draft) },
      {
        onSuccess: () => sileo.success({ description: t('companies.updated') }),
        onError: (err) => setDrawerError(userFacingApiError(err, t('companies.error.save'))),
      },
    );
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setDeleteOpen(false);
    setDeleteTarget(null);
    setSelected(null);
    remove.mutate(targetId, {
      onSuccess: () => sileo.success({ description: t('companies.deleted') }),
      onError: (err) => {
        setError(userFacingApiError(err, t('companies.error.delete')));
        setDeleteOpen(true);
      },
    });
  };

  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <p className="text-sm text-muted-foreground">{t('companies.subtitle')}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() =>
                exportDirectoryCsv(
                  'empresas.csv',
                  [t('companies.field.name'), t('companies.field.taxId'), t('companies.field.phoneNumber'), t('companies.field.email'), t('companies.field.website')],
                  filtered.map((row) => [row.name, row.taxId, row.phoneNumber, row.email, row.website ?? '']),
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              {t('directory.export')}
            </Button>
            {canCreate && (
              <Button onClick={() => { setSelected(null); setError(''); setFormData(EMPTY_FORM); setFormOpen(true); }}>
                <Plus className="h-3.5 w-3.5" />
                {t('companies.new')}
              </Button>
            )}
          </div>
        </div>

        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

        <DirectoryKpiStrip
          items={[
            { icon: <Building2 className="h-4 w-4" />, label: t('companies.title'), value: String(companies.length), hint: t('companies.kpi.hint') },
            { icon: <ShieldCheck className="h-4 w-4" />, iconClass: 'text-sky-300', label: t('companies.kpi.withholding'), value: String(withholdingCount), hint: t('customers.kpi.withholdingHint') },
            { icon: <Globe className="h-4 w-4" />, iconClass: 'text-primary', label: t('companies.kpi.website'), value: String(websiteCount), hint: t('companies.field.website') },
          ]}
        />

        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative w-full lg:w-[290px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9 pr-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t('companies.searchPlaceholder')} aria-label={t('common.search')} data-table-search="" />
            {!search ? <SearchShortcutHint /> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <DirectoryFilterChip active={filter === 'all'} label={t('directory.filter.all')} count={companies.length} onClick={() => { setFilter('all'); setPage(1); }} />
            <DirectoryFilterChip active={filter === 'withholding'} label={t('customers.filter.withholding')} count={withholdingCount} onClick={() => { setFilter('withholding'); setPage(1); }} />
            <DirectoryFilterChip active={filter === 'website'} label={t('companies.filter.website')} count={websiteCount} onClick={() => { setFilter('website'); setPage(1); }} />
          </div>
          <div className="lg:ml-auto">
            <Select value={sort} onValueChange={(value) => setSort(value as CompanySort)}>
              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="name">{t('directory.sort.name')}</SelectItem>
                <SelectItem value="id">{t('directory.sort.id')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <TableKeyboardRoot
          className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
          data-testid="companies-table"
          onPagePrev={() => setPage(safePage - 1)}
          onPageNext={() => setPage(safePage + 1)}
          canPagePrev={safePage > 1}
          canPageNext={safePage < Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))}
        >
          {isLoading ? (
            <div className="space-y-2 p-4" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : pageRows.length === 0 ? (
            <EmptyState icon={Building2} title={companies.length === 0 ? t('companies.empty') : t('common.noResults')} description={companies.length === 0 ? undefined : t('common.noResultsHint')} />
          ) : (
            <>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full border-collapse" aria-label={t('companies.title')}>
                  <thead>
                    <tr className="bg-muted/40 text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <th className="px-2.5 py-2.5">{t('companies.field.name')}</th>
                      <th className="px-2.5 py-2.5">{t('companies.field.taxId')}</th>
                      <th className="px-2.5 py-2.5">{t('companies.field.phoneNumber')}</th>
                      <th className="px-2.5 py-2.5">{t('companies.field.email')}</th>
                      <th className="px-2.5 py-2.5">{t('companies.field.website')}</th>
                      <th className="px-2.5 py-2.5">{t('customers.table.withholding')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((row) => {
                      const selectedRow = selectedLive?.id === row.id;
                      const mobile = isMobilePhone(row.phoneNumber);
                      return (
                        <tr
                          key={row.id}
                          tabIndex={0}
                          className={`cursor-pointer border-b border-border/70 text-[12.5px] last:border-b-0 ${selectedRow ? 'bg-primary/10 shadow-[inset_3px_0_0_var(--primary)]' : 'hover:bg-muted/40'}`}
                          onClick={() => { setDrawerError(''); setSelected(row); }}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              setSelected(row);
                            }
                          }}
                        >
                          <td className="h-11 px-2.5">
                            <div className="flex items-center gap-2.5">
                              <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-border bg-muted text-[10.5px] font-bold text-sky-300">{companyInitials(row.name)}</div>
                              <span className="font-semibold">{row.name}</span>
                            </div>
                          </td>
                          <td className="px-2.5 font-mono text-[11.5px]">{row.taxId}</td>
                          <td className="px-2.5 text-muted-foreground">
                            {row.phoneNumber ? (
                              <a href={mobile ? whatsappUrl(row.phoneNumber, '') : `tel:${row.phoneNumber}`} target={mobile ? '_blank' : undefined} rel={mobile ? 'noopener noreferrer' : undefined} className="inline-flex items-center gap-1.5 hover:text-primary" onClick={(event) => event.stopPropagation()}>
                                {mobile ? <MessageCircle className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
                                {row.phoneNumber}
                              </a>
                            ) : '—'}
                          </td>
                          <td className="px-2.5 text-muted-foreground">{dash(row.email)}</td>
                          <td className="px-2.5 text-muted-foreground">{dash(row.website)}</td>
                          <td className="px-2.5">
                            {row.isWithholdingAgent ? (
                              <DirectoryStatusTag tone="neu">{tp('customers.agentPercent', { percent: String(row.withholdingPercentage ?? 75) })}</DirectoryStatusTag>
                            ) : <span className="text-muted-foreground">—</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="space-y-2 p-3 lg:hidden">
                {pageRows.map((row) => (
                  <button key={row.id} type="button" onClick={() => setSelected(row)} className={`w-full rounded-xl border p-3 text-left ${selectedLive?.id === row.id ? 'border-primary/55 bg-primary/10' : 'border-border bg-background'}`}>
                    <div className="font-semibold">{row.name}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">{row.taxId}</div>
                    <div className="mt-2 text-xs text-muted-foreground">{dash(row.phoneNumber)}</div>
                    <div className="mt-1 truncate text-xs text-muted-foreground">{dash(row.email)} · {dash(row.website)}</div>
                  </button>
                ))}
              </div>
              <DirectoryPagination page={safePage} pageSize={PAGE_SIZE} total={filtered.length} noun={t('companies.title').toLowerCase()} onPageChange={setPage} />
            </>
          )}
        </TableKeyboardRoot>
      </div>

      <CompanyDrawer
        company={selectedLive}
        canEdit={canEdit}
        canDelete={canDelete}
        saving={update.isPending}
        error={drawerError}
        onClose={() => setSelected(null)}
        onSave={handleSave}
        onDelete={() => {
          if (!selectedLive) return;
          setDeleteTarget(selectedLive);
          setDeleteOpen(true);
        }}
      />

      <SlideForm open={formOpen} title={t('companies.new')} onClose={() => setFormOpen(false)} panel={
        <div className="space-y-4">
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="space-y-2"><Label>{t('companies.field.taxId')}</Label><Input value={formData.taxId} onChange={(e) => setFormData({ ...formData, taxId: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('companies.field.name')}</Label><Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('companies.field.address')}</Label><Input value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('companies.field.phoneNumber')}</Label><Input value={formData.phoneNumber} onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('companies.field.email')}</Label><Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('companies.field.website')}</Label><Input value={formData.website ?? ''} onChange={(e) => setFormData({ ...formData, website: e.target.value })} /></div>
          <div className="flex items-center gap-2"><Switch checked={formData.isWithholdingAgent ?? false} onCheckedChange={(checked) => setFormData({ ...formData, isWithholdingAgent: checked })} /><Label>{t('companies.field.isWithholdingAgent')}</Label></div>
          <Button data-form-submit="" onClick={handleCreate} disabled={create.isPending} className="w-full">{create.isPending ? t('common.saving') : t('common.save')}</Button>
        </div>
      }>
        <span className="sr-only">{t('companies.title')}</span>
      </SlideForm>

      <ConfirmDialog
        open={deleteOpen}
        title={t('companies.delete')}
        message={tp('companies.deleteConfirm', { name: deleteTarget?.name ?? '' })}
        confirmLabel={t('common.delete')}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteOpen(false); setDeleteTarget(null); }}
        loading={remove.isPending}
      />
    </>
  );
}
