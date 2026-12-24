'use client';

import { Tags } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { RowActions } from '@/features/reference-crud/components/row-actions';
import { StatusTag } from '@/features/reference-crud/components/status-tag';
import { TableFooter } from '@/features/reference-crud/components/table-footer';
import type { CategoryRow } from '@/features/categories/lib/category-tree';
import { useI18n } from '@/i18n';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';

interface CategoriesTableProps {
  rows: CategoryRow[];
  loading: boolean;
  selectedId: string | null;
  page: number;
  pageSize: number;
  canEdit: boolean;
  canDelete: boolean;
  onPageChange: (page: number) => void;
  onSelect: (row: CategoryRow) => void;
  onEdit: (row: CategoryRow) => void;
  onDelete: (row: CategoryRow) => void;
}

export function CategoriesTable({
  rows,
  loading,
  selectedId,
  page,
  pageSize,
  canEdit,
  canDelete,
  onPageChange,
  onSelect,
  onEdit,
  onDelete,
}: CategoriesTableProps) {
  const { t, tp } = useI18n();
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);

  if (loading) {
    return (
      <div className="space-y-2 rounded-xl border border-border bg-card p-4" aria-busy="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card">
        <EmptyState icon={Tags} title={t('categories.empty')} description={t('categories.emptyHint')} />
      </div>
    );
  }

  return (
    <TableKeyboardRoot
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
      onPagePrev={() => onPageChange(page - 1)}
      onPageNext={() => onPageChange(page + 1)}
      canPagePrev={page > 1}
      canPageNext={page < totalPages}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse" aria-label={t('categories.tableLabel')}>
          <thead>
            <tr className="bg-[#181d23] text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
              <th className="px-2.5 py-2.5">{t('categories.field.category')}</th>
              <th className="px-2.5 py-2.5">{t('categories.field.description')}</th>
              <th className="px-2.5 py-2.5">{t('categories.field.parent')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('categories.field.products')}</th>
              <th className="px-2.5 py-2.5">{t('categories.field.status')}</th>
              <th className="w-24 px-2.5 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => {
              const selected = selectedId === row.id;
              return (
                <tr
                  key={row.id}
                  tabIndex={0}
                  className={`cursor-pointer border-b border-[#232b34] last:border-b-0 ${
                    selected ? 'bg-primary/[0.07] shadow-[inset_3px_0_0_#5eead4]' : 'hover:bg-elevated/40'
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
                    <div className="flex items-center">
                      {row.depth > 0 && (
                        <>
                          <span className="inline-block" style={{ width: row.depth * 22 }} />
                          <span className="mr-2 text-[#4f5b67]">└</span>
                        </>
                      )}
                      <div
                        className={`mr-2.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[#323d49] bg-elevated ${
                          selected ? 'text-primary' : 'text-muted-foreground'
                        }`}
                      >
                        <Tags className="h-3.5 w-3.5" />
                      </div>
                      <div>
                        <div className={`text-[12.5px] font-semibold ${row.available ? '' : 'text-[#8b98a5]'}`}>
                          {row.name}
                        </div>
                        {row.childCount > 0 && (
                          <div className="mt-px text-[11px] text-[#6b7886]">
                            {tp('categories.childCount', { count: String(row.childCount) })}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="h-11 max-w-[240px] truncate px-2.5 text-[12.5px] text-[#a9b6c2]">
                    {row.description || '—'}
                  </td>
                  <td className="h-11 px-2.5">
                    {row.parent?.name ? (
                      <span className="inline-flex h-[21px] items-center rounded-md border border-border bg-[#232b34] px-2 text-[11.5px] font-medium text-[#c9d4de]">
                        {row.parent.name}
                      </span>
                    ) : (
                      <span className="text-[#4f5b67]">—</span>
                    )}
                  </td>
                  <td className="h-11 px-2.5 text-right text-[12.5px] tabular-nums">{row.productCount}</td>
                  <td className="h-11 px-2.5">
                    <StatusTag
                      active={row.available}
                      activeLabel={t('categories.statusActive')}
                      inactiveLabel={t('categories.statusInactive')}
                    />
                  </td>
                  <td className="h-11 px-2.5" onClick={(e) => e.stopPropagation()}>
                    <RowActions
                      editLabel={t('common.edit')}
                      deleteLabel={t('common.delete')}
                      moreLabel={t('common.more')}
                      onEdit={canEdit ? () => onEdit(row) : undefined}
                      onDelete={canDelete ? () => onDelete(row) : undefined}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <TableFooter
        label={tp('categories.showing', { shown: String(pageRows.length), total: String(rows.length) })}
        page={page}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </TableKeyboardRoot>
  );
}
