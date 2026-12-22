'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface ReferenceModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  icon: ReactNode;
  error?: string;
  saving?: boolean;
  saveLabel: string;
  cancelLabel: string;
  hint: string;
  onClose: () => void;
  onSave: () => void;
  children: ReactNode;
}

export function ReferenceModal({
  open,
  title,
  subtitle,
  icon,
  error,
  saving,
  saveLabel,
  cancelLabel,
  hint,
  onClose,
  onSave,
  children,
}: ReferenceModalProps) {
  const onSaveRef = useRef(onSave);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        onSaveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[min(90vh,720px)] w-full flex-col gap-0 overflow-hidden rounded-[14px] border-[#3a4652] bg-card p-0 shadow-[0_30px_80px_rgba(0,0,0,.6)] sm:max-w-[560px]"
      >
        <div className="flex items-start gap-3 border-b border-border px-5 pt-[18px] pb-3.5">
          <div className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-lg border border-[#323d49] bg-elevated text-primary">
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <DialogTitle className="font-heading text-[17px] font-bold tracking-tight">
              {title}
            </DialogTitle>
            {subtitle ? (
              <DialogDescription className="mt-0.5 text-[12.5px] text-muted-foreground">
                {subtitle}
              </DialogDescription>
            ) : (
              <DialogDescription className="sr-only">{title}</DialogDescription>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-[7px] border border-border text-muted-foreground"
            aria-label={cancelLabel}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {children}
        </div>
        <div className="flex items-center gap-2 border-t border-border bg-[#1a2027] px-5 py-3">
          <span className="hidden text-[11.5px] text-[#6b7886] sm:inline">{hint}</span>
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="outline" className="h-8 rounded-lg" onClick={onClose}>
              {cancelLabel}
            </Button>
            <Button type="button" className="h-8 rounded-lg" onClick={onSave} disabled={saving}>
              <Check className="h-3.5 w-3.5" />
              {saveLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
