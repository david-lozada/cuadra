'use client';

import {
  useLayoutEffect,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { getFloatingPortalContainer, OVERLAY_Z } from '@/lib/overlay';

interface FloatingPortalProps {
  children: ReactNode;
}

export function FloatingPortal({ children }: FloatingPortalProps) {
  if (typeof document === 'undefined') return null;
  return createPortal(children, getFloatingPortalContainer() ?? document.body);
}

interface AnchoredMenuOptions {
  align?: 'start' | 'end';
  side?: 'bottom' | 'top';
  matchWidth?: boolean;
  gap?: number;
}

export function useAnchoredMenuStyle(
  anchorRef: RefObject<HTMLElement | null>,
  open: boolean,
  options: AnchoredMenuOptions = {},
): CSSProperties {
  const { align = 'start', side = 'bottom', matchWidth = true, gap = 4 } = options;
  const [style, setStyle] = useState<CSSProperties>({
    position: 'fixed',
    zIndex: OVERLAY_Z.floating,
    pointerEvents: 'auto',
  });

  useLayoutEffect(() => {
    if (!open) return;

    const update = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const next: CSSProperties = {
        position: 'fixed',
        zIndex: OVERLAY_Z.floating,
        pointerEvents: 'auto',
      };

      if (side === 'bottom') {
        next.top = rect.bottom + gap;
      } else {
        next.bottom = window.innerHeight - rect.top + gap;
      }

      if (align === 'end') {
        next.right = window.innerWidth - rect.right;
      } else {
        next.left = rect.left;
      }

      if (matchWidth) {
        next.width = rect.width;
      }

      setStyle(next);
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [align, anchorRef, gap, matchWidth, open, side]);

  return style;
}
