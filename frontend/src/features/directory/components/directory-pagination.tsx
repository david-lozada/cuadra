'use client';

import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';

interface DirectoryPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  noun: string;
  onPageChange: (page: number) => void;
}

export function DirectoryPagination({ page, pageSize, total, noun, onPageChange }: DirectoryPaginationProps) {
  const { t, tp } = useI18n();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border px-3.5 py-2.5 text-xs text-muted-foreground">
      <span className="tabular-nums">{tp('directory.showing', { start: String(start), end: String(end), total: String(total), noun })}</span>
      <div className="flex items-center gap-3">
        <span>
          {t('common.rowsPerPage')} <b className="text-foreground">{pageSize}</b>
        </span>
        <div className="flex gap-1">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            {t('common.previous')}
          </Button>
          <span className="grid min-w-7 place-items-center rounded-md border border-border bg-muted px-2 tabular-nums text-foreground">
            {page}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
            {t('common.next')}
          </Button>
        </div>
      </div>
    </div>
  );
}
