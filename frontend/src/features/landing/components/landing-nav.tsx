'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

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
        'sticky top-0 z-40 border-b bg-[#FBF8F2]/85 backdrop-blur-md transition-colors',
        scrolled ? 'border-[#E7E0D4]' : 'border-transparent',
      )}
    >
      <nav
        className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10"
        aria-label={t('landing.nav.aria')}
      >
        <a href="#top" className="font-heading text-lg font-extrabold text-[#0F766E]">
          Cuadra
        </a>
        <div className="hidden items-center gap-6 text-sm font-medium text-[#5B6764] md:flex">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="transition-colors hover:text-[#14201E]">
              {t(link.labelKey)}
            </a>
          ))}
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <Link
            href="/login"
            className="rounded-xl px-3 py-2 text-sm font-semibold text-[#14201E] transition-colors hover:bg-white"
          >
            {t('landing.nav.login')}
          </Link>
          <Link
            href="/login"
            className="landing-btn-primary rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0d675f]"
          >
            <span className="text-white">{t('landing.nav.start')}</span>
          </Link>
        </div>
        <button
          type="button"
          className="rounded-xl border border-[#E7E0D4] bg-white p-2 text-[#14201E] md:hidden"
          aria-expanded={open}
          aria-controls="landing-mobile-menu"
          aria-label={open ? t('landing.nav.closeMenu') : t('landing.nav.menu')}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        </button>
      </nav>
      {open && (
        <div id="landing-mobile-menu" className="border-t border-[#E7E0D4] bg-[#FBF8F2] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1 text-sm font-medium text-[#14201E]">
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
              className="landing-btn-primary mt-1 rounded-xl bg-[#0F766E] px-4 py-3 text-center font-semibold text-white"
              onClick={() => setOpen(false)}
            >
              <span className="text-white">{t('landing.nav.start')}</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
