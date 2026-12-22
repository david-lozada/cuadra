import { cn } from '@/lib/utils';

export function MarketingShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'landing min-h-screen bg-[#111315] font-sans text-[#F5F7FA] antialiased',
        className,
      )}
    >
      {children}
    </div>
  );
}
