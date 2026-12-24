'use client';

import { useEffect, type RefObject } from 'react';
import {
  findSubmitControl,
  getFormFields,
  isFloatingLayerOpen,
  isHTMLElement,
  isInsideKeyboardOffRegion,
  isNumberInput,
  isTextareaElement,
  submitContainer,
} from '@/lib/keyboard';

interface UseFormKeyboardNavigationOptions {
  enabled?: boolean;
  onSubmit?: () => void;
}

function focusField(field: HTMLElement): void {
  field.focus({ preventScroll: true });
  field.scrollIntoView?.({ block: 'nearest' });
  if (field instanceof HTMLInputElement && field.type !== 'checkbox' && field.type !== 'radio') {
    field.select?.();
  }
}

export function useFormKeyboardNavigation(
  containerRef: RefObject<HTMLElement | null>,
  options: UseFormKeyboardNavigationOptions = {},
): void {
  const { enabled = true, onSubmit } = options;

  useEffect(() => {
    if (!enabled) return;
    const container = containerRef.current;
    if (!container) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (isInsideKeyboardOffRegion(event.target) || container.closest('[data-keyboard-nav="off"]')) return;

      const target = event.target;
      const modifierSubmit = (event.ctrlKey || event.metaKey) && event.key === 'Enter';
      if (modifierSubmit) {
        event.preventDefault();
        submitContainer(container, onSubmit);
        return;
      }

      if (isFloatingLayerOpen(container.ownerDocument)) return;
      if (isTextareaElement(target)) return;

      const fields = getFormFields(container);
      const active = isHTMLElement(target) ? target : null;
      const currentIndex = active
        ? fields.findIndex((field) => field === active || field.contains(active))
        : -1;

      const move = (delta: number) => {
        if (currentIndex < 0) return false;
        const next = fields[currentIndex + delta];
        if (!next) return false;
        focusField(next);
        return true;
      };

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (isNumberInput(target)) event.preventDefault();
        if (currentIndex < 0) return;
        const moved = move(event.key === 'ArrowDown' ? 1 : -1);
        if (moved) event.preventDefault();
        return;
      }

      if (event.key !== 'Enter' || event.shiftKey || event.altKey) return;
      if (!active) return;
      if (active.tagName === 'BUTTON' || active.getAttribute('role') === 'button') return;
      if (active instanceof HTMLInputElement && (active.type === 'submit' || active.type === 'button' || active.type === 'checkbox')) {
        return;
      }
      if (currentIndex < 0) return;

      const next = fields[currentIndex + 1];
      event.preventDefault();
      if (next) {
        focusField(next);
        return;
      }

      const submit = findSubmitControl(container);
      if (submit) submit.focus();
      submitContainer(container, onSubmit);
    };

    container.addEventListener('keydown', onKeyDown);
    return () => container.removeEventListener('keydown', onKeyDown);
  }, [containerRef, enabled, onSubmit]);
}
