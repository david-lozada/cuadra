import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function LandingCard({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[#E7E0D4] bg-white shadow-[0_10px_30px_rgba(20,32,30,0.04)]',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
