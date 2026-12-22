import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function LandingCard({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-white/[0.08] bg-[#181B20] shadow-[0_18px_40px_rgba(0,0,0,0.28)]',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
