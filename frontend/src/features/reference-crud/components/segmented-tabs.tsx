'use client';

interface SegmentedTabsProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

export function SegmentedTabs<T extends string>({
  value,
  options,
  onChange,
}: SegmentedTabsProps<T>) {
  return (
    <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`rounded-md px-2.5 py-1 text-xs whitespace-nowrap ${
              selected
                ? 'bg-elevated font-semibold text-foreground'
                : 'font-medium text-muted-foreground'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
