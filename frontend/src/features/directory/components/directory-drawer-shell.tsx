'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useFormKeyboardNavigation } from '@/hooks/use-form-keyboard-navigation';

interface DirectoryDrawerShellProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function DirectoryDrawerShell({ open, title, onClose, children }: DirectoryDrawerShellProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  useFormKeyboardNavigation(dialogRef, { enabled: open });

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    if (open && !node.open) {
      if (typeof node.showModal === 'function') node.showModal();
      else node.setAttribute('open', '');
    }
    if (!open && node.open) {
      if (typeof node.close === 'function') node.close();
      else node.removeAttribute('open');
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="directory-drawer-title"
      onClose={onClose}
      className="fixed inset-y-0 right-0 left-auto z-50 m-0 h-dvh max-h-none w-full max-w-none flex-col overflow-visible border-0 border-l border-border bg-card p-0 text-foreground shadow-[-28px_0_56px_rgba(0,0,0,0.5)] open:flex backdrop:bg-black/45 md:w-[420px] md:backdrop:bg-black/30"
    >
      <span id="directory-drawer-title" className="sr-only">{title}</span>
      <Button
        variant="outline"
        size="icon-sm"
        onClick={onClose}
        aria-label={t('common.close')}
        className="absolute top-4 right-4"
      >
        <X className="h-3.5 w-3.5" />
      </Button>
      {children}
    </dialog>
  );
}
