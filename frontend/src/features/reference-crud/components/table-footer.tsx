'use client';

interface TableFooterProps {
  label: string;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function TableFooter({ label, page, totalPages, onPageChange }: TableFooterProps) {
  return (
    <div className="mt-auto flex items-center justify-between border-t border-border px-3.5 py-2.5 text-xs text-muted-foreground">
      <span>{label}</span>
      <div className="flex gap-1">
        <button
          type="button"
          className="grid h-[26px] min-w-[26px] place-items-center rounded-md border border-border text-muted-foreground disabled:opacity-40"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="previous"
        >
          ‹
        </button>
        <span className="grid h-[26px] min-w-[26px] place-items-center rounded-md border border-[#3a4652] bg-elevated text-foreground">
          {page}
        </span>
        <button
          type="button"
          className="grid h-[26px] min-w-[26px] place-items-center rounded-md border border-border text-muted-foreground disabled:opacity-40"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="next"
        >
          ›
        </button>
      </div>
    </div>
  );
}
