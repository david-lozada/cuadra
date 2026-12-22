'use client';

interface StatusTagProps {
  active: boolean;
  activeLabel: string;
  inactiveLabel: string;
}

export function StatusTag({ active, activeLabel, inactiveLabel }: StatusTagProps) {
  return (
    <span
      className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${
        active ? 'bg-primary/12 text-primary' : 'bg-elevated text-muted-foreground'
      }`}
    >
      {active ? activeLabel : inactiveLabel}
    </span>
  );
}
