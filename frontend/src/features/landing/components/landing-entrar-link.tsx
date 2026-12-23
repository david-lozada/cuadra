'use client';

import type { MouseEvent, ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';

const PRESS_FEEDBACK_MS = 100;

export function LandingEntrarLink({
  href = '/login',
  className,
  children,
  onClick,
}: {
  href?: string;
  className?: string;
  children: ReactNode;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }

    event.preventDefault();
    const prefersReducedMotion =
      Boolean(reduceMotion) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      router.push(href);
      return;
    }

    window.setTimeout(() => {
      router.push(href);
    }, PRESS_FEEDBACK_MS);
  };

  return (
    <Link
      href={href}
      className={cn('landing-btn-entrar inline-flex items-center justify-center', className)}
      onClick={handleClick}
    >
      {children}
    </Link>
  );
}
