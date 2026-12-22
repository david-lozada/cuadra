'use client';

import type { ReactNode } from 'react';

export interface SummaryItem {
  label: string;
  value: string;
  hint?: string;
  icon: ReactNode;
}

export function SummaryStrip({ items }: { items: SummaryItem[] }) {
  return (
    <div
      className={`mb-3 grid overflow-hidden rounded-xl border border-border bg-card ${
        items.length >= 4 ? 'grid-cols-2 lg:grid-cols-4' : items.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'
      }`}
    >
      {items.map((item, index) => (
        <div
          key={item.label}
          className={`flex min-w-0 items-center gap-3 px-4 py-3 ${
            index < items.length - 1 ? 'border-b border-border sm:border-b-0 sm:border-r' : ''
          }`}
        >
          <div className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[9px] bg-elevated text-muted-foreground">
            {item.icon}
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {item.label}
            </div>
            <div className="mt-0.5 truncate font-heading text-[19px] font-bold tracking-tight tabular-nums">
              {item.value}
            </div>
            {item.hint && (
              <div className="truncate text-xs text-muted-foreground">{item.hint}</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
