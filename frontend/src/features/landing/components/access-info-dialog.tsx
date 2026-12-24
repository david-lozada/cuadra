'use client';

import { useState } from 'react';
import { useI18n } from '@/i18n';
import { LandingEntrarLink } from './landing-entrar-link';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export function AccessInfoTrigger({ className }: { className?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={cn(
          'inline-flex items-center justify-center rounded-2xl border border-white/[0.08] bg-[#181B20] px-5 py-3 text-sm font-semibold text-[#F5F7FA] transition-colors hover:border-[#14B8A6]/40',
          className,
        )}
        onClick={() => setOpen(true)}
      >
        {t('landing.access.trigger')}
      </button>
      <AccessInfoDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

export function AccessInfoDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        overlayClassName="landing-access-overlay"
        className="landing-access-dialog h-auto max-h-[calc(100vh-2rem)] min-h-0 w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-white/[0.08] bg-[#181B20] p-6 text-[#F5F7FA] shadow-none sm:max-w-lg"
      >
        <DialogHeader className="gap-3 text-left">
          <p className="text-xs font-semibold tracking-[0.16em] text-[#14B8A6] uppercase">Cuadra</p>
          <DialogTitle className="font-heading text-2xl font-semibold tracking-tight text-[#F5F7FA]">
            {t('landing.access.title')}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-[#A1A8B3]">
            {t('landing.access.description')}
          </DialogDescription>
        </DialogHeader>
        <ol className="space-y-3 text-sm leading-relaxed text-[#A1A8B3]">
          <li className="rounded-2xl border border-white/[0.08] bg-[#1D2128] px-4 py-3">
            {t('landing.access.adminOnly')}
          </li>
          <li className="rounded-2xl border border-white/[0.08] bg-[#1D2128] px-4 py-3">
            {t('landing.access.superAdmin')}
          </li>
          <li className="rounded-2xl border border-white/[0.08] bg-[#1D2128] px-4 py-3">
            {t('landing.access.signIn')}
          </li>
        </ol>
        <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            className="inline-flex h-11 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#1D2128] px-4 text-sm font-semibold text-[#F5F7FA] transition-colors hover:border-[#14B8A6]/40"
            onClick={() => onOpenChange(false)}
          >
            {t('common.close')}
          </button>
          <LandingEntrarLink className="landing-btn-primary inline-flex h-11 items-center justify-center rounded-2xl bg-[#14B8A6] px-4 text-sm font-semibold text-[#06201B] hover:bg-[#2dd4bf]">
            <span className="text-[#06201B]">{t('landing.access.loginCta')}</span>
          </LandingEntrarLink>
        </div>
      </DialogContent>
    </Dialog>
  );
}
