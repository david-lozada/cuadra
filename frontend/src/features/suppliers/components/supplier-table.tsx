'use client';

import { MessageCircle, Phone, Truck } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { DirectoryPagination } from '@/features/directory/components/directory-pagination';
import { DirectoryStatusTag } from '@/features/directory/components/directory-status-tag';
import type { PartyBalance } from '@/features/directory/lib/balances';
import { dash, formatVes } from '@/features/directory/lib/format';
import { companyInitials, isMobilePhone } from '@/features/directory/lib/identity';
import { whatsappUrl } from '@/features/directory/lib/whatsapp';
import type { Supplier } from '@/features/suppliers/models/supplier.model';
import { useI18n } from '@/i18n';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';

interface SupplierTableProps {
  loading: boolean;
  emptyCatalog: boolean;
  emptyDescription?: string;
  rows: Supplier[];
  selectedId: string | null;
  balancesAvailable: boolean;
  balances: Map<string, PartyBalance> | undefined;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onSelect: (supplier: Supplier) => void;
}

export function SupplierTable({
  loading,
  emptyCatalog,
  emptyDescription,
  rows,
  selectedId,
  balancesAvailable,
  balances,
  page,
  pageSize,
  total,
  onPageChange,
  onSelect,
}: SupplierTableProps) {
  const { t, locale } = useI18n();

  return (
    <TableKeyboardRoot
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
      data-testid="suppliers-table"
      onPagePrev={() => onPageChange(page - 1)}
      onPageNext={() => onPageChange(page + 1)}
      canPagePrev={page > 1}
      canPageNext={page < Math.max(1, Math.ceil(total / pageSize))}
    >
      {loading ? (
        <div className="space-y-2 p-4" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
      ) : rows.length === 0 ? (
        <EmptyState icon={Truck} title={emptyCatalog ? t('suppliers.empty') : t('common.noResults')} description={emptyCatalog ? emptyDescription : t('common.noResultsHint')} />
      ) : (
        <>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse" aria-label={t('suppliers.title')}>
              <thead>
                <tr className="bg-muted/40 text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-2.5 py-2.5">{t('suppliers.field.companyName')}</th>
                  <th className="px-2.5 py-2.5">{t('suppliers.field.taxId')}</th>
                  <th className="px-2.5 py-2.5">{t('suppliers.field.phoneNumber')}</th>
                  <th className="px-2.5 py-2.5">{t('suppliers.field.email')}</th>
                  <th className="px-2.5 py-2.5">{t('customers.table.withholding')}</th>
                  {balancesAvailable && <th className="px-2.5 py-2.5 text-right">{t('suppliers.kpi.payable')}</th>}
                  <th className="px-2.5 py-2.5">{t('customers.table.status')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const selectedRow = selectedId === row.id;
                  const balance = balances?.get(row.id)?.balance ?? 0;
                  const mobile = isMobilePhone(row.phoneNumber);
                  return (
                    <tr
                      key={row.id}
                      tabIndex={0}
                      className={`cursor-pointer border-b border-border/70 text-[12.5px] last:border-b-0 ${selectedRow ? 'bg-primary/10 shadow-[inset_3px_0_0_var(--primary)]' : 'hover:bg-muted/40'}`}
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
                          <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-border bg-muted text-[10.5px] font-bold text-sky-300">{companyInitials(row.companyName)}</div>
                          <div>
                            <div className={`font-semibold ${row.available ? '' : 'text-muted-foreground'}`}>{row.companyName}</div>
                            {row.businessName && <div className="text-[11px] text-muted-foreground">{row.businessName}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="px-2.5 font-mono text-[11.5px]">{dash(row.taxId)}</td>
                      <td className="px-2.5 text-muted-foreground">
                        {row.phoneNumber ? (
                          <a href={mobile ? whatsappUrl(row.phoneNumber, '') : `tel:${row.phoneNumber}`} target={mobile ? '_blank' : undefined} rel={mobile ? 'noopener noreferrer' : undefined} className="inline-flex items-center gap-1.5 hover:text-primary" onClick={(event) => event.stopPropagation()}>
                            {mobile ? <MessageCircle className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
                            {row.phoneNumber}
                          </a>
                        ) : '—'}
                      </td>
                      <td className="px-2.5 text-muted-foreground">{dash(row.email)}</td>
                      <td className="px-2.5">{row.taxWithholdingAgent ? <DirectoryStatusTag tone="neu">{t('directory.yes')}</DirectoryStatusTag> : <span className="text-muted-foreground">—</span>}</td>
                      {balancesAvailable && (
                        <td className={`px-2.5 text-right tabular-nums font-semibold ${balance > 0 ? 'text-warning' : 'text-muted-foreground'}`}>{balance > 0 ? formatVes(balance, locale) : '—'}</td>
                      )}
                      <td className="px-2.5">
                        <DirectoryStatusTag tone={row.available ? 'ok' : 'neu'}>{row.available ? t('directory.active') : t('directory.inactive')}</DirectoryStatusTag>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 p-3 lg:hidden">
            {rows.map((row) => (
              <button key={row.id} type="button" onClick={() => onSelect(row)} className={`w-full rounded-xl border p-3 text-left ${selectedId === row.id ? 'border-primary/55 bg-primary/10' : 'border-border bg-background'}`}>
                <div className="font-semibold">{row.companyName}</div>
                <div className="font-mono text-[11px] text-muted-foreground">{dash(row.taxId)}</div>
                <div className="mt-2 text-xs text-muted-foreground">{dash(row.phoneNumber)}</div>
              </button>
            ))}
          </div>
          <DirectoryPagination page={page} pageSize={pageSize} total={total} noun={t('suppliers.title').toLowerCase()} onPageChange={onPageChange} />
        </>
      )}
    </TableKeyboardRoot>
  );
}
