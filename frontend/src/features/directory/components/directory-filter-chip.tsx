'use client';

interface DirectoryFilterChipProps {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}

export function DirectoryFilterChip({ active, label, count, onClick }: DirectoryFilterChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-[30px] items-center gap-1.5 rounded-full border px-3 text-[12.5px] whitespace-nowrap ${
        active
          ? 'border-primary/55 bg-primary/12 font-semibold text-primary'
          : 'border-border bg-card font-medium text-muted-foreground'
      }`}
    >
      {label}
      <b className={`text-[10.5px] tabular-nums ${active ? 'text-primary' : 'text-muted-foreground'}`}>{count}</b>
    </button>
  );
}
