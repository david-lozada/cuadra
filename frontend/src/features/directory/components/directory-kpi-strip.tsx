'use client';

import type { ReactNode } from 'react';

export interface DirectoryKpi {
  icon: ReactNode;
  iconClass?: string;
  label: string;
  value: string;
  valueClass?: string;
  hint?: string;
}

export function DirectoryKpiStrip({ items }: { items: DirectoryKpi[] }) {
  return (
    <div className={`mb-3 grid overflow-hidden rounded-xl border border-border bg-card ${items.length >= 4 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2 lg:grid-cols-3'}`}>
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <div
            key={item.label}
            className={`flex items-center gap-3 border-border px-4 py-3 ${last ? '' : 'border-b lg:border-b-0 lg:border-r'} ${last ? '' : 'odd:border-r lg:odd:border-r-0'}`}
          >
            <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground ${item.iconClass ?? ''}`}>
              {item.icon}
            </div>
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{item.label}</div>
              <div className={`font-heading text-lg font-bold tracking-tight tabular-nums ${item.valueClass ?? ''}`}>{item.value}</div>
            </div>
            {item.hint && (
              <span className="ml-auto hidden max-w-[42%] truncate text-xs text-muted-foreground 2xl:inline">{item.hint}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
