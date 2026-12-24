'use client';

import { useRef, type HTMLAttributes, type ReactNode } from 'react';
import { useTableKeyboardNavigation } from '@/hooks/use-table-keyboard-navigation';

interface TableKeyboardRootProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  onPagePrev?: () => void;
  onPageNext?: () => void;
  canPagePrev?: boolean;
  canPageNext?: boolean;
  enabled?: boolean;
}

export function TableKeyboardRoot({
  children,
  onPagePrev,
  onPageNext,
  canPagePrev,
  canPageNext,
  enabled = true,
  ...props
}: TableKeyboardRootProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  useTableKeyboardNavigation({
    containerRef,
    enabled,
    onPagePrev,
    onPageNext,
    canPagePrev,
    canPageNext,
  });

  return (
    <div ref={containerRef} data-table-keyboard="" {...props}>
      {children}
    </div>
  );
}
