'use client';

import { Building2, MessageCircle, Phone, Users } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { DirectoryPagination } from '@/features/directory/components/directory-pagination';
import { DirectoryStatusTag } from '@/features/directory/components/directory-status-tag';
import type { PartyBalance } from '@/features/directory/lib/balances';
import { dash, formatVes } from '@/features/directory/lib/format';
import { customerDisplayName, isBusinessTaxId, isMobilePhone, personInitials } from '@/features/directory/lib/identity';
import { whatsappUrl } from '@/features/directory/lib/whatsapp';
import type { Customer } from '@/features/customers/models/customer.model';
import { useI18n } from '@/i18n';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';

interface CustomerTableProps {
  loading: boolean;
  emptyCatalog: boolean;
  rows: Customer[];
  selectedId: string | null;
  balancesAvailable: boolean;
  balances: Map<string, PartyBalance> | undefined;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onSelect: (customer: Customer) => void;
}

export function CustomerTable({
  loading,
  emptyCatalog,
  rows,
  selectedId,
  balancesAvailable,
  balances,
  page,
  pageSize,
  total,
  onPageChange,
  onSelect,
}: CustomerTableProps) {
  const { t, tp, locale } = useI18n();

  return (
    <TableKeyboardRoot
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
      data-testid="customers-table"
      onPagePrev={() => onPageChange(page - 1)}
      onPageNext={() => onPageChange(page + 1)}
      canPagePrev={page > 1}
      canPageNext={page < Math.max(1, Math.ceil(total / pageSize))}
    >
      {loading ? (
        <div className="space-y-2 p-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={Users} title={emptyCatalog ? t('customers.empty') : t('common.noResults')} description={emptyCatalog ? undefined : t('common.noResultsHint')} />
      ) : (
        <>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse" aria-label={t('customers.title')}>
              <thead>
                <tr className="bg-muted/40 text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-2.5 py-2.5">{t('customers.table.customer')}</th>
                  <th className="px-2.5 py-2.5">{t('customers.table.idCardNumber')}</th>
                  <th className="px-2.5 py-2.5">{t('customers.field.phoneNumber')}</th>
                  <th className="px-2.5 py-2.5">{t('customers.field.email')}</th>
                  <th className="px-2.5 py-2.5">{t('customers.table.withholding')}</th>
                  {balancesAvailable && <th className="px-2.5 py-2.5 text-right">{t('customers.kpi.receivable')}</th>}
                  <th className="px-2.5 py-2.5">{t('customers.table.status')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const selectedRow = selectedId === row.id;
                  const business = isBusinessTaxId(row.idCardNumber);
                  const balance = balances?.get(row.id)?.balance ?? 0;
                  const mobile = isMobilePhone(row.phoneNumber);
                  return (
                    <tr
                      key={row.id}
                      tabIndex={0}
                      className={`cursor-pointer border-b border-border/70 text-[12.5px] last:border-b-0 ${
                        selectedRow ? 'bg-primary/10 shadow-[inset_3px_0_0_var(--primary)]' : 'hover:bg-muted/40'
                      }`}
                      onClick={() => onSelect(row)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onSelect(row);
                        }
                      }}
                    >
                      <td className="h-11 px-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className={`grid h-7 w-7 shrink-0 place-items-center border border-border bg-muted text-[10.5px] font-bold ${business ? 'rounded-lg text-sky-300' : 'rounded-full text-muted-foreground'}`}>
                            {business ? <Building2 className="h-3.5 w-3.5" /> : personInitials(row.firstName, row.lastName)}
                          </div>
                          <span className={`font-semibold ${row.available ? '' : 'text-muted-foreground'}`}>{customerDisplayName(row.firstName, row.lastName)}</span>
                        </div>
                      </td>
                      <td className="px-2.5 font-mono text-[11.5px]">{row.idCardNumber}</td>
                      <td className="px-2.5 text-muted-foreground">
                        {row.phoneNumber ? (
                          <a
                            href={mobile ? whatsappUrl(row.phoneNumber, '') : `tel:${row.phoneNumber}`}
                            target={mobile ? '_blank' : undefined}
                            rel={mobile ? 'noopener noreferrer' : undefined}
                            className="inline-flex items-center gap-1.5 hover:text-primary"
                            onClick={(event) => event.stopPropagation()}
                          >
                            {mobile ? <MessageCircle className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
                            {row.phoneNumber}
                          </a>
                        ) : '—'}
                      </td>
                      <td className="px-2.5 text-muted-foreground">{dash(row.email)}</td>
                      <td className="px-2.5">
                        {row.isWithholdingAgent ? (
                          <DirectoryStatusTag tone="neu">{tp('customers.agentPercent', { percent: String(row.withholdingPercentage ?? 75) })}</DirectoryStatusTag>
                        ) : <span className="text-muted-foreground">—</span>}
                      </td>
                      {balancesAvailable && (
                        <td className={`px-2.5 text-right tabular-nums font-semibold ${balance > 0 ? 'text-warning' : 'text-muted-foreground'}`}>
                          {balance > 0 ? formatVes(balance, locale) : '—'}
                        </td>
                      )}
                      <td className="px-2.5">
                        <DirectoryStatusTag tone={row.available ? 'ok' : 'neu'}>
                          {row.available ? t('directory.active') : t('directory.inactive')}
                        </DirectoryStatusTag>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-2 p-3 lg:hidden">
            {rows.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => onSelect(row)}
                className={`w-full rounded-xl border p-3 text-left ${selectedId === row.id ? 'border-primary/55 bg-primary/10' : 'border-border bg-background'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold">{customerDisplayName(row.firstName, row.lastName)}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">{row.idCardNumber}</div>
                  </div>
                  <DirectoryStatusTag tone={row.available ? 'ok' : 'neu'}>
                    {row.available ? t('directory.active') : t('directory.inactive')}
                  </DirectoryStatusTag>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{dash(row.phoneNumber)}</span>
                  {balancesAvailable && (balances?.get(row.id)?.balance ?? 0) > 0 && (
                    <span className="tabular-nums font-semibold text-warning">{formatVes(balances?.get(row.id)?.balance ?? 0, locale)}</span>
                  )}
                </div>
              </button>
            ))}
          </div>

          <DirectoryPagination
            page={page}
            pageSize={pageSize}
            total={total}
            noun={t('customers.title').toLowerCase()}
            onPageChange={onPageChange}
          />
        </>
      )}
    </TableKeyboardRoot>
  );
}
