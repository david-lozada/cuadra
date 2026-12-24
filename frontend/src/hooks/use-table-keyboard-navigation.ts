'use client';

import { useEffect, type RefObject } from 'react';
import {
  applyRovingTabIndex,
  findPageSearchInput,
  focusTableRow,
  getTableRows,
  isButtonLike,
  isFloatingLayerOpen,
  isHTMLElement,
  isModalOpen,
  isTextEntryElement,
} from '@/lib/keyboard';

interface UseTableKeyboardNavigationOptions {
  containerRef: RefObject<HTMLElement | null>;
  enabled?: boolean;
  onPagePrev?: () => void;
  onPageNext?: () => void;
  canPagePrev?: boolean;
  canPageNext?: boolean;
  searchRoot?: ParentNode | null;
}

function closestRow(target: EventTarget | null, rows: HTMLElement[]): HTMLElement | null {
  if (!isHTMLElement(target)) return null;
  return rows.find((row) => row === target || row.contains(target)) ?? null;
}

function activateRow(row: HTMLElement): void {
  const nestedAction = row.querySelector<HTMLElement>(':scope > button, :scope > [data-kb-activate]');
  (nestedAction ?? row).click();
}

export function useTableKeyboardNavigation({
  containerRef,
  enabled = true,
  onPagePrev,
  onPageNext,
  canPagePrev = true,
  canPageNext = true,
  searchRoot,
}: UseTableKeyboardNavigationOptions): void {
  useEffect(() => {
    if (!enabled) return;
    const container = containerRef.current;
    if (!container) return;

    const syncRows = () => {
      const rows = getTableRows(container);
      if (rows.length === 0) return rows;
      const active = rows.findIndex((row) => row === document.activeElement || row.contains(document.activeElement));
      applyRovingTabIndex(rows, active >= 0 ? active : 0);
      return rows;
    };

    syncRows();

    const observer = new MutationObserver(() => {
      syncRows();
    });
    observer.observe(container, { childList: true, subtree: true });

    const onFocusIn = (event: FocusEvent) => {
      const rows = getTableRows(container);
      const row = closestRow(event.target, rows);
      if (!row) return;
      applyRovingTabIndex(rows, rows.indexOf(row));
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (isFloatingLayerOpen()) return;

      const target = event.target;
      const rows = getTableRows(container);
      const row = closestRow(target, rows);
      const typing = isTextEntryElement(target);
      const insideControl = isButtonLike(target) && target !== row;

      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (typing || isModalOpen()) return;
        const search = findPageSearchInput(searchRoot ?? container.ownerDocument);
        if (!search) return;
        event.preventDefault();
        search.focus();
        search.select?.();
        return;
      }

      if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && event.altKey) {
        if (typing || insideControl) return;
        if (!container.contains(document.activeElement) && document.activeElement !== container) return;
        if (event.key === 'ArrowLeft' && onPagePrev && canPagePrev) {
          event.preventDefault();
          onPagePrev();
        }
        if (event.key === 'ArrowRight' && onPageNext && canPageNext) {
          event.preventDefault();
          onPageNext();
        }
        return;
      }

      if (typing || isModalOpen()) return;
      if (rows.length === 0) return;

      const currentIndex = row ? rows.indexOf(row) : -1;
      const moveTo = (index: number) => {
        const next = rows[Math.max(0, Math.min(rows.length - 1, index))];
        if (!next) return;
        applyRovingTabIndex(rows, rows.indexOf(next));
        focusTableRow(next);
      };

      if (event.key === 'ArrowDown') {
        if (insideControl && !row) return;
        if (currentIndex < 0 && !container.contains(document.activeElement)) return;
        event.preventDefault();
        moveTo(currentIndex < 0 ? 0 : currentIndex + 1);
        return;
      }

      if (event.key === 'ArrowUp') {
        if (insideControl && !row) return;
        if (currentIndex < 0 && !container.contains(document.activeElement)) return;
        event.preventDefault();
        moveTo(currentIndex < 0 ? 0 : currentIndex - 1);
        return;
      }

      if (event.key === 'Home') {
        if (currentIndex < 0) return;
        event.preventDefault();
        moveTo(0);
        return;
      }

      if (event.key === 'End') {
        if (currentIndex < 0) return;
        event.preventDefault();
        moveTo(rows.length - 1);
        return;
      }

      if ((event.key === 'Enter' || event.key === ' ') && row && !insideControl) {
        if (event.key === ' ' && isButtonLike(target)) return;
        event.preventDefault();
        activateRow(row);
      }
    };

    container.addEventListener('focusin', onFocusIn);
    container.addEventListener('keydown', onKeyDown);
    return () => {
      observer.disconnect();
      container.removeEventListener('focusin', onFocusIn);
      container.removeEventListener('keydown', onKeyDown);
    };
  }, [
    canPageNext,
    canPagePrev,
    containerRef,
    enabled,
    onPageNext,
    onPagePrev,
    searchRoot,
  ]);
}
