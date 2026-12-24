'use client';

import { useMemo, useState } from 'react';
import { Building2, Download, HandCoins, Plus, Search, ShieldCheck, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { SlideForm } from '@/components/ui/slide-form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { RoleGuard } from '@/components/ui/role-guard';
import { useCustomers } from '@/features/customers/hooks/use-customers';
import { Customer, CreateCustomerRequest } from '@/features/customers/models/customer.model';
import { CustomerDrawer } from '@/features/customers/components/customer-drawer';
import { CustomerTable } from '@/features/customers/components/customer-table';
import { toCustomerUpdate, type CustomerDraft } from '@/features/customers/lib/customer-draft';
import { DirectoryKpiStrip } from '@/features/directory/components/directory-kpi-strip';
import { DirectoryFilterChip } from '@/features/directory/components/directory-filter-chip';
import { SearchShortcutHint } from '@/components/ui/search-shortcut-hint';
import { customerDisplayName, isBusinessTaxId } from '@/features/directory/lib/identity';
import { formatVes } from '@/features/directory/lib/format';
import { exportDirectoryCsv } from '@/features/directory/lib/export-csv';
import { sumBalances } from '@/features/directory/lib/balances';
import { useReceivableBalances } from '@/features/directory/hooks/use-party-balances';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { useQuery } from '@tanstack/react-query';
import { exchangeRateService } from '@/features/exchange-rates/services/exchange-rate.service';

type CustomerFilter = 'all' | 'people' | 'companies' | 'balance' | 'withholding';
type CustomerSort = 'name' | 'id' | 'balance';

const PAGE_SIZE = 13;
const EMPTY_FORM: CreateCustomerRequest = {
  idCardNumber: '',
  firstName: '',
  lastName: '',
  address: '',
  phoneNumber: '',
  email: '',
  isWithholdingAgent: false,
  withholdingPercentage: 75,
  withholdingProof: '',
};

export default function CustomersPage() {
  const { items: customers, isLoading, create, update, remove } = useCustomers();
  const { t, tp, locale } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canEdit = hasMinLevel(effectiveRoleSlug, 60);
  const canDelete = hasMinLevel(effectiveRoleSlug, 80);
  const balancesQuery = useReceivableBalances(true);
  const balancesAvailable = balancesQuery.isSuccess;
  const rateQuery = useQuery({
    queryKey: ['exchange-rates', 'latest'],
    queryFn: () => exchangeRateService.getLatest(),
    retry: false,
  });

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CustomerFilter>('all');
  const [sort, setSort] = useState<CustomerSort>('name');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [formData, setFormData] = useState<CreateCustomerRequest>(EMPTY_FORM);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [error, setError] = useState('');
  const [drawerError, setDrawerError] = useState('');

  const peopleCount = customers.filter((row) => !isBusinessTaxId(row.idCardNumber)).length;
  const companyCount = customers.length - peopleCount;
  const activeCount = customers.filter((row) => row.available).length;
  const withholdingCount = customers.filter((row) => row.isWithholdingAgent).length;
  const withBalanceCount = balancesAvailable
    ? customers.filter((row) => (balancesQuery.data?.get(row.id)?.balance ?? 0) > 0).length
    : 0;

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const rows = customers.filter((row) => {
      const haystack = `${row.firstName} ${row.lastName} ${row.idCardNumber} ${row.phoneNumber ?? ''} ${row.email ?? ''}`.toLowerCase();
      if (needle && !haystack.includes(needle)) return false;
      if (filter === 'people') return !isBusinessTaxId(row.idCardNumber);
      if (filter === 'companies') return isBusinessTaxId(row.idCardNumber);
      if (filter === 'withholding') return row.isWithholdingAgent;
      if (filter === 'balance') return (balancesQuery.data?.get(row.id)?.balance ?? 0) > 0;
      return true;
    });
    return [...rows].sort((a, b) => {
      if (sort === 'id') return a.idCardNumber.localeCompare(b.idCardNumber, 'es');
      if (sort === 'balance') {
        return (balancesQuery.data?.get(b.id)?.balance ?? 0) - (balancesQuery.data?.get(a.id)?.balance ?? 0);
      }
      return customerDisplayName(a.firstName, a.lastName).localeCompare(customerDisplayName(b.firstName, b.lastName), 'es');
    });
  }, [customers, search, filter, sort, balancesQuery.data]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const selectedLive = selected ? customers.find((row) => row.id === selected.id) ?? selected : null;

  const openCreate = () => {
    setSelected(null);
    setError('');
    setFormData(EMPTY_FORM);
    setFormOpen(true);
  };

  const handleCreate = () => {
    setError('');
    setFormOpen(false);
    create.mutate(
      { ...formData, withholdingProof: formData.withholdingProof || undefined },
      {
        onSuccess: () => sileo.success({ description: t('customers.created') }),
        onError: (err) => {
          setError(userFacingApiError(err, t('customers.error.save')));
          setFormOpen(true);
        },
      },
    );
  };

  const handleSave = (draft: CustomerDraft) => {
    if (!selectedLive) return;
    setDrawerError('');
    update.mutate(
      { id: selectedLive.id, data: toCustomerUpdate(draft) },
      {
        onSuccess: () => sileo.success({ description: t('customers.updated') }),
        onError: (err) => setDrawerError(userFacingApiError(err, t('customers.error.save'))),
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
      onSuccess: () => sileo.success({ description: t('customers.deleted') }),
      onError: (err) => {
        setError(userFacingApiError(err, t('customers.error.delete')));
        setDeleteOpen(true);
      },
    });
  };

  const kpis = [
    {
      icon: <Users className="h-4 w-4" />,
      label: t('customers.title'),
      value: customers.length.toLocaleString(locale === 'en' ? 'en-US' : 'es-VE'),
      hint: tp('customers.kpi.split', { people: String(peopleCount), companies: String(companyCount) }),
    },
    {
      icon: <ShieldCheck className="h-4 w-4" />,
      iconClass: 'text-primary',
      label: t('directory.activePlural'),
      value: String(activeCount),
      hint: tp('directory.inactiveCount', { count: String(customers.length - activeCount) }),
    },
    ...(balancesAvailable
      ? [{
          icon: <HandCoins className="h-4 w-4" />,
          iconClass: 'bg-warning/10 text-warning',
          label: t('customers.kpi.receivable'),
          value: String(withBalanceCount),
          valueClass: 'text-warning',
          hint: formatVes(sumBalances(balancesQuery.data ?? new Map()), locale),
        }]
      : []),
    {
      icon: <Building2 className="h-4 w-4" />,
      iconClass: 'text-sky-300',
      label: t('customers.kpi.withholding'),
      value: String(withholdingCount),
      hint: t('customers.kpi.withholdingHint'),
    },
  ];

  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <p className="text-sm text-muted-foreground">{t('customers.subtitle')}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() =>
                exportDirectoryCsv(
                  'clientes.csv',
                  [t('customers.field.firstName'), t('customers.field.lastName'), t('customers.field.idCardNumber'), t('customers.field.phoneNumber'), t('customers.field.email')],
                  filtered.map((row) => [row.firstName, row.lastName, row.idCardNumber, row.phoneNumber ?? '', row.email ?? '']),
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              {t('directory.export')}
            </Button>
            <RoleGuard minLevel={60}>
              <Button onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" />
                {t('customers.new')}
              </Button>
            </RoleGuard>
          </div>
        </div>

        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

        <DirectoryKpiStrip items={kpis} />

        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative w-full lg:w-[290px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9 pr-9"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder={t('customers.searchPlaceholder')}
              aria-label={t('common.search')}
              data-table-search=""
            />
            {!search ? <SearchShortcutHint /> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <DirectoryFilterChip active={filter === 'all'} label={t('directory.filter.all')} count={customers.length} onClick={() => { setFilter('all'); setPage(1); }} />
            <DirectoryFilterChip active={filter === 'people'} label={t('customers.filter.people')} count={peopleCount} onClick={() => { setFilter('people'); setPage(1); }} />
            <DirectoryFilterChip active={filter === 'companies'} label={t('customers.filter.companies')} count={companyCount} onClick={() => { setFilter('companies'); setPage(1); }} />
            {balancesAvailable && (
              <DirectoryFilterChip active={filter === 'balance'} label={t('customers.filter.balance')} count={withBalanceCount} onClick={() => { setFilter('balance'); setPage(1); }} />
            )}
            <DirectoryFilterChip active={filter === 'withholding'} label={t('customers.filter.withholding')} count={withholdingCount} onClick={() => { setFilter('withholding'); setPage(1); }} />
          </div>
          <div className="lg:ml-auto">
            <Select value={sort} onValueChange={(value) => setSort(value as CustomerSort)}>
              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="name">{t('directory.sort.name')}</SelectItem>
                <SelectItem value="id">{t('directory.sort.id')}</SelectItem>
                {balancesAvailable && <SelectItem value="balance">{t('directory.sort.balance')}</SelectItem>}
              </SelectContent>
            </Select>
          </div>
        </div>

        <CustomerTable
          loading={isLoading}
          emptyCatalog={customers.length === 0}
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

      <CustomerDrawer
        customer={selectedLive}
        canEdit={canEdit}
        canDelete={canDelete}
        saving={update.isPending}
        error={drawerError}
        balance={selectedLive ? balancesQuery.data?.get(selectedLive.id) : undefined}
        balancesAvailable={balancesAvailable}
        bcvRate={rateQuery.data?.rateBcvUsd ?? 0}
        onClose={() => setSelected(null)}
        onSave={handleSave}
        onDelete={() => {
          if (!selectedLive) return;
          setDeleteTarget(selectedLive);
          setDeleteOpen(true);
        }}
      />

      <SlideForm open={formOpen} title={t('customers.new')} onClose={() => setFormOpen(false)} panel={
        <div className="space-y-4">
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="space-y-2"><Label>{t('customers.field.idCardNumber')}</Label><Input value={formData.idCardNumber} onChange={(e) => setFormData({ ...formData, idCardNumber: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('customers.field.firstName')}</Label><Input value={formData.firstName} onChange={(e) => setFormData({ ...formData, firstName: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('customers.field.lastName')}</Label><Input value={formData.lastName} onChange={(e) => setFormData({ ...formData, lastName: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('customers.field.address')}</Label><Input value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('customers.field.phoneNumber')}</Label><Input value={formData.phoneNumber} onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t('customers.field.email')}</Label><Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} /></div>
          <div className="flex items-center gap-2">
            <Switch checked={formData.isWithholdingAgent ?? false} onCheckedChange={(checked) => setFormData({ ...formData, isWithholdingAgent: checked })} />
            <Label>{t('customers.field.isWithholdingAgent')}</Label>
          </div>
          {formData.isWithholdingAgent && (
            <div className="space-y-2">
              <Label>{t('customers.field.withholdingPercentage')}</Label>
              <Select value={String(formData.withholdingPercentage ?? 75)} onValueChange={(value) => setFormData({ ...formData, withholdingPercentage: Number(value) })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="75">75%</SelectItem>
                  <SelectItem value="100">100%</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <Button data-form-submit="" onClick={handleCreate} disabled={create.isPending} className="w-full">
            {create.isPending ? t('common.saving') : t('common.save')}
          </Button>
        </div>
      }>
        <span className="sr-only">{t('customers.title')}</span>
      </SlideForm>

      <ConfirmDialog
        open={deleteOpen}
        title={t('customers.delete')}
        message={tp('customers.deleteConfirm', { name: deleteTarget ? customerDisplayName(deleteTarget.firstName, deleteTarget.lastName) : '' })}
        confirmLabel={t('common.delete')}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteOpen(false); setDeleteTarget(null); }}
        loading={remove.isPending}
      />
    </>
  );
}
