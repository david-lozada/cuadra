'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { CuadraLogo } from '@/components/brand/cuadra-logo';

const NAV_LINKS = [
  { href: '#producto', labelKey: 'landing.nav.product' },
  { href: '#como-funciona', labelKey: 'landing.nav.how' },
  { href: '#precios', labelKey: 'landing.nav.pricing' },
  { href: '#faq', labelKey: 'landing.nav.faq' },
] as const;

export function LandingNav() {
  const { t } = useI18n();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b bg-[#111315] transition-colors',
        scrolled ? 'border-white/[0.08]' : 'border-transparent',
      )}
    >
      <nav
        className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10"
        aria-label={t('landing.nav.aria')}
      >
        <a href="#top" className="inline-flex items-center">
          <CuadraLogo variant="full" size={28} theme="dark" />
        </a>
        <div className="hidden items-center gap-6 text-sm font-medium text-[#9CA3AF] md:flex">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="transition-colors hover:text-[#F5F7FA]">
              {t(link.labelKey)}
            </a>
          ))}
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <Link
            href="/login"
            className="rounded-xl px-3 py-2 text-sm font-semibold text-[#F5F7FA] transition-colors hover:bg-[#181B20]"
          >
            {t('landing.nav.login')}
          </Link>
          <Link
            href="/login"
            className="landing-btn-primary rounded-xl bg-[#14B8A6] px-4 py-2 text-sm font-semibold text-[#06201B] transition-colors hover:bg-[#2dd4bf]"
          >
            <span className="text-[#06201B]">{t('landing.nav.start')}</span>
          </Link>
        </div>
        <button
          type="button"
          className="rounded-xl border border-white/[0.08] bg-[#181B20] p-2 text-[#F5F7FA] md:hidden"
          aria-expanded={open}
          aria-controls="landing-mobile-menu"
          aria-label={open ? t('landing.nav.closeMenu') : t('landing.nav.menu')}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        </button>
      </nav>
      {open && (
        <div id="landing-mobile-menu" className="border-t border-white/[0.08] bg-[#111315] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1 text-sm font-medium text-[#F5F7FA]">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="rounded-lg px-1 py-3" onClick={() => setOpen(false)}>
                {t(link.labelKey)}
              </a>
            ))}
            <Link href="/login" className="rounded-lg px-1 py-3" onClick={() => setOpen(false)}>
              {t('landing.nav.login')}
            </Link>
            <Link
              href="/login"
              className="landing-btn-primary mt-1 rounded-xl bg-[#14B8A6] px-4 py-3 text-center font-semibold text-[#06201B]"
              onClick={() => setOpen(false)}
            >
              <span className="text-[#06201B]">{t('landing.nav.start')}</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
