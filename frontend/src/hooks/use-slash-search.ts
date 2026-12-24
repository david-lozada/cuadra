'use client';

import { useEffect } from 'react';
import { findPageSearchInput, isModalOpen, isTextEntryElement } from '@/lib/keyboard';

export function useSlashSearch(enabled = true): void {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.defaultPrevented) return;
      if (isTextEntryElement(event.target) || isModalOpen()) return;
      const search = findPageSearchInput();
      if (!search) return;
      event.preventDefault();
      search.focus();
      search.select?.();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
