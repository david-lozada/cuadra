'use client';

interface DirectoryStatusTagProps {
  tone: 'ok' | 'neu' | 'warn' | 'info';
  children: string;
}

const TONE: Record<DirectoryStatusTagProps['tone'], string> = {
  ok: 'bg-primary/12 text-primary',
  neu: 'bg-muted text-muted-foreground',
  warn: 'bg-warning/12 text-warning',
  info: 'bg-sky-300/12 text-sky-300',
};

export function DirectoryStatusTag({ tone, children }: DirectoryStatusTagProps) {
  return (
    <span className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold whitespace-nowrap ${TONE[tone]}`}>
      {children}
    </span>
  );
}
