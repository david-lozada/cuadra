'use client';

import { useMemo, useState } from 'react';
import { Building2, Download, HandCoins, Plus, Search, ShieldCheck, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { SlideForm } from '@/components/ui/slide-form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { RoleGuard } from '@/components/ui/role-guard';
import { useSuppliers } from '@/features/suppliers/hooks/use-suppliers';
import { Supplier, CreateSupplierRequest } from '@/features/suppliers/models/supplier.model';
import { SupplierDrawer } from '@/features/suppliers/components/supplier-drawer';
import { SupplierTable } from '@/features/suppliers/components/supplier-table';
import { toSupplierUpdate, type SupplierDraft } from '@/features/suppliers/lib/supplier-draft';
import { DirectoryKpiStrip } from '@/features/directory/components/directory-kpi-strip';
import { DirectoryFilterChip } from '@/features/directory/components/directory-filter-chip';
import { SearchShortcutHint } from '@/components/ui/search-shortcut-hint';
import { formatVes } from '@/features/directory/lib/format';
import { exportDirectoryCsv } from '@/features/directory/lib/export-csv';
import { sumBalances } from '@/features/directory/lib/balances';
import { usePayableBalances } from '@/features/directory/hooks/use-party-balances';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { PlanReadonlyBanner } from '@/components/plan/plan-readonly-banner';

type SupplierFilter = 'all' | 'active' | 'balance' | 'withholding';
type SupplierSort = 'name' | 'id' | 'balance';

const PAGE_SIZE = 13;
const EMPTY_FORM: CreateSupplierRequest = {
  companyName: '',
  businessName: '',
  fiscalAddress: '',
  taxId: '',
  taxWithholdingAgent: false,
  firstName: '',
  lastName: '',
  address: '',
  phoneNumber: '',
  email: '',
};

export default function SuppliersPage() {
  const { items: suppliers, isLoading, create, update, remove } = useSuppliers();
  const { t, tp, locale } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canWriteByPlan = usePlanLevel('negocio');
  const canEdit = hasMinLevel(effectiveRoleSlug, 60) && canWriteByPlan;
  const canDelete = hasMinLevel(effectiveRoleSlug, 80) && canWriteByPlan;
  const canReadPayables = usePlanLevel('negocio');
  const balancesQuery = usePayableBalances(canReadPayables);
  const balancesAvailable = balancesQuery.isSuccess;

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<SupplierFilter>('all');
  const [sort, setSort] = useState<SupplierSort>('name');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [formData, setFormData] = useState<CreateSupplierRequest>(EMPTY_FORM);
  const [selected, setSelected] = useState<Supplier | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null);
  const [error, setError] = useState('');
  const [drawerError, setDrawerError] = useState('');

  const activeCount = suppliers.filter((row) => row.available).length;
  const withholdingCount = suppliers.filter((row) => row.taxWithholdingAgent).length;
  const withBalanceCount = balancesAvailable
    ? suppliers.filter((row) => (balancesQuery.data?.get(row.id)?.balance ?? 0) > 0).length
    : 0;

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const rows = suppliers.filter((row) => {
      const haystack = `${row.companyName} ${row.businessName ?? ''} ${row.taxId ?? ''} ${row.phoneNumber ?? ''} ${row.email ?? ''}`.toLowerCase();
      if (needle && !haystack.includes(needle)) return false;
      if (filter === 'active') return row.available;
      if (filter === 'withholding') return row.taxWithholdingAgent;
      if (filter === 'balance') return (balancesQuery.data?.get(row.id)?.balance ?? 0) > 0;
      return true;
    });
    return [...rows].sort((a, b) => {
      if (sort === 'id') return (a.taxId ?? '').localeCompare(b.taxId ?? '', 'es');
      if (sort === 'balance') return (balancesQuery.data?.get(b.id)?.balance ?? 0) - (balancesQuery.data?.get(a.id)?.balance ?? 0);
      return a.companyName.localeCompare(b.companyName, 'es');
    });
  }, [suppliers, search, filter, sort, balancesQuery.data]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const selectedLive = selected ? suppliers.find((row) => row.id === selected.id) ?? selected : null;

  const handleCreate = () => {
    setError('');
    setFormOpen(false);
    create.mutate(
      {
        ...formData,
        businessName: formData.businessName || undefined,
        fiscalAddress: formData.fiscalAddress || undefined,
        taxId: formData.taxId || undefined,
      },
      {
        onSuccess: () => sileo.success({ description: t('suppliers.created') }),
        onError: (err) => {
          setError(userFacingApiError(err, t('suppliers.error.save')));
          setFormOpen(true);
        },
      },
    );
  };

  const handleSave = (draft: SupplierDraft) => {
    if (!selectedLive) return;
    setDrawerError('');
    update.mutate(
      { id: selectedLive.id, data: toSupplierUpdate(draft) },
      {
        onSuccess: () => sileo.success({ description: t('suppliers.updated') }),
        onError: (err) => setDrawerError(userFacingApiError(err, t('suppliers.error.save'))),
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
      onSuccess: () => sileo.success({ description: t('suppliers.deleted') }),
      onError: (err) => {
        setError(userFacingApiError(err, t('suppliers.error.delete')));
        setDeleteOpen(true);
      },
    });
  };

  const kpis = [
    {
      icon: <Truck className="h-4 w-4" />,
      label: t('suppliers.title'),
      value: String(suppliers.length),
      hint: tp('directory.inactiveCount', { count: String(suppliers.length - activeCount) }),
    },
    {
      icon: <ShieldCheck className="h-4 w-4" />,
      iconClass: 'text-primary',
      label: t('directory.activePlural'),
      value: String(activeCount),
      hint: tp('directory.inactiveCount', { count: String(suppliers.length - activeCount) }),
    },
    ...(balancesAvailable
      ? [{
          icon: <HandCoins className="h-4 w-4" />,
          iconClass: 'bg-warning/10 text-warning',
          label: t('suppliers.kpi.payable'),
          value: String(withBalanceCount),
          valueClass: 'text-warning',
          hint: formatVes(sumBalances(balancesQuery.data ?? new Map()), locale),
        }]
      : []),
    {
      icon: <Building2 className="h-4 w-4" />,
      iconClass: 'text-sky-300',
      label: t('suppliers.kpi.withholding'),
      value: String(withholdingCount),
      hint: t('customers.kpi.withholdingHint'),
    },
  ];

  return (
    <>
      <div className="flex flex-col gap-3">
        {!canWriteByPlan && <PlanReadonlyBanner messageKey="plan.readonly.suppliers" />}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <p className="text-sm text-muted-foreground">{t('suppliers.subtitle')}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() =>
                exportDirectoryCsv(
                  'proveedores.csv',
                  [t('suppliers.field.companyName'), t('suppliers.field.taxId'), t('suppliers.field.phoneNumber'), t('suppliers.field.email')],
                  filtered.map((row) => [row.companyName, row.taxId ?? '', row.phoneNumber ?? '', row.email ?? '']),
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              {t('directory.export')}
            </Button>
            {canWriteByPlan && (
              <RoleGuard minLevel={60}>
                <Button onClick={() => { setSelected(null); setError(''); setFormData(EMPTY_FORM); setFormOpen(true); }}>
                  <Plus className="h-3.5 w-3.5" />
                  {t('suppliers.new')}
                </Button>
              </RoleGuard>
            )}
          </div>
        </div>

        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        <DirectoryKpiStrip items={kpis} />

        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative w-full lg:w-[290px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9 pr-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t('suppliers.searchPlaceholder')} aria-label={t('common.search')} data-table-search="" />
            {!search ? <SearchShortcutHint /> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <DirectoryFilterChip active={filter === 'all'} label={t('directory.filter.all')} count={suppliers.length} onClick={() => { setFilter('all'); setPage(1); }} />
            <DirectoryFilterChip active={filter === 'active'} label={t('directory.activePlural')} count={activeCount} onClick={() => { setFilter('active'); setPage(1); }} />
            {balancesAvailable && (
              <DirectoryFilterChip active={filter === 'balance'} label={t('suppliers.filter.balance')} count={withBalanceCount} onClick={() => { setFilter('balance'); setPage(1); }} />
            )}
            <DirectoryFilterChip active={filter === 'withholding'} label={t('customers.filter.withholding')} count={withholdingCount} onClick={() => { setFilter('withholding'); setPage(1); }} />
          </div>
          <div className="lg:ml-auto">
            <Select value={sort} onValueChange={(value) => setSort(value as SupplierSort)}>
              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="name">{t('directory.sort.name')}</SelectItem>
                <SelectItem value="id">{t('directory.sort.id')}</SelectItem>
                {balancesAvailable && <SelectItem value="balance">{t('directory.sort.balance')}</SelectItem>}
              </SelectContent>
            </Select>
          </div>
        </div>

        <SupplierTable
          loading={isLoading}
          emptyCatalog={suppliers.length === 0}
          emptyDescription={canWriteByPlan ? undefined : t('plan.readonly.suppliers')}
          rows={pageRows}
          selectedId={selectedLive?.id ?? null}
          balancesAvailable={balancesAvailable}
          balances={balancesQuery.data}
          page={safePage}
          pageSize={PAGE_SIZE}
          total={filtered.length}
          onPageChange={setPage}
          onSelect={(row) => { setDrawerError(''); setSelected(row); }}
        />
      </div>

      <SupplierDrawer
        supplier={selectedLive}
        canEdit={canEdit}
        canDelete={canDelete}
        saving={update.isPending}
        error={drawerError}
        balance={selectedLive ? balancesQuery.data?.get(selectedLive.id) : undefined}
        balancesAvailable={balancesAvailable}
        onClose={() => setSelected(null)}
        onSave={handleSave}
        onDelete={() => {
          if (!selectedLive) return;
          setDeleteTarget(selectedLive);
          setDeleteOpen(true);
        }}
      />

      <SlideForm open={formOpen} title={t('suppliers.new')} onClose={() => setFormOpen(false)} panel={
        <div className="space-y-4">
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="space-y-2"><Label>{t('suppliers.field.companyName')}</Label><Input value={formData.companyName} onChange={(e) => setFormData({ ...formData, companyName: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('suppliers.field.businessName')}</Label><Input value={formData.businessName} onChange={(e) => setFormData({ ...formData, businessName: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('suppliers.field.fiscalAddress')}</Label><Input value={formData.fiscalAddress} onChange={(e) => setFormData({ ...formData, fiscalAddress: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('suppliers.field.taxId')}</Label><Input value={formData.taxId} onChange={(e) => setFormData({ ...formData, taxId: e.target.value })} /></div>
          <div className="flex items-center gap-2"><Switch checked={formData.taxWithholdingAgent ?? false} onCheckedChange={(checked) => setFormData({ ...formData, taxWithholdingAgent: checked })} /><Label>{t('suppliers.field.taxWithholdingAgent')}</Label></div>
          <div className="space-y-2"><Label>{t('suppliers.field.firstName')}</Label><Input value={formData.firstName} onChange={(e) => setFormData({ ...formData, firstName: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('suppliers.field.lastName')}</Label><Input value={formData.lastName} onChange={(e) => setFormData({ ...formData, lastName: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('suppliers.field.phoneNumber')}</Label><Input value={formData.phoneNumber} onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('suppliers.field.email')}</Label><Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} /></div>
          <Button data-form-submit="" onClick={handleCreate} disabled={create.isPending} className="w-full">{create.isPending ? t('common.saving') : t('common.save')}</Button>
        </div>
      }>
        <span className="sr-only">{t('suppliers.title')}</span>
      </SlideForm>

      <ConfirmDialog
        open={deleteOpen}
        title={t('suppliers.delete')}
        message={tp('suppliers.deleteConfirm', { name: deleteTarget?.companyName ?? '' })}
        confirmLabel={t('common.delete')}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteOpen(false); setDeleteTarget(null); }}
        loading={remove.isPending}
      />
    </>
  );
}
