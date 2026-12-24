'use client';

import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, Package } from 'lucide-react';
import { useI18n } from '@/i18n';
import { LandingCard } from './landing-card';
import { AnimatedMoney } from './animated-money';
import { CurrencyToggle } from './currency-toggle';
import { CashClosePreview } from './cash-close-preview';
import {
  DEMO_BCV_RATE,
  DEMO_PRODUCTS,
  INITIAL_DEMO_CART,
  addDemoProduct,
  cartTotals,
  formatDemoMoney,
  productById,
  type DemoCartLine,
  type DemoCurrency,
  type DemoProductId,
} from '../lib/landing-demo';
import { LANDING_EASE } from '../lib/landing-motion';
import { cn } from '@/lib/utils';

const CATEGORY_KEYS = {
  'harina-pan': 'landing.pos.categoryFood',
  'cafe-500g': 'landing.pos.categoryDrinks',
  'aceite-1l': 'landing.pos.categoryFood',
} as const;

export function LivePosPreview() {
  const { t, tp } = useI18n();
  const reduceMotion = useReducedMotion();
  const [currency, setCurrency] = useState<DemoCurrency>('USD');
  const [cart, setCart] = useState<DemoCartLine[]>(INITIAL_DEMO_CART);
  const [pane, setPane] = useState<'sale' | 'close'>('sale');
  const totals = useMemo(() => cartTotals(cart, DEMO_BCV_RATE), [cart]);

  const money = (usd: number, ves: number) => (currency === 'USD' ? usd : ves);
  const secondary = (usd: number, ves: number) => (currency === 'USD' ? ves : usd);
  const secondaryCurrency: DemoCurrency = currency === 'USD' ? 'VES' : 'USD';

  const addProduct = (productId: DemoProductId) => {
    setCart((current) => addDemoProduct(current, productId));
  };

  return (
    <LandingCard className="overflow-hidden p-0" aria-label={t('landing.pos.previewLabel')}>
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#1D2128] px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="flex gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-white/20" />
            <span className="size-2.5 rounded-full bg-white/20" />
            <span className="size-2.5 rounded-full bg-white/20" />
          </span>
          <p className="font-heading text-sm font-semibold text-[#F5F7FA]">{t('landing.pos.windowTitle')}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#14B8A6]/40 bg-[#132B2B] px-2.5 py-1 text-xs font-semibold text-[#5EEAD4]">
          <CheckCircle2 className="size-3.5" aria-hidden />
          {t('landing.pos.cuadrado')}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
        <div className="flex gap-1 rounded-xl border border-white/[0.08] bg-[#111315] p-1">
          {(['sale', 'close'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                pane === tab ? 'bg-[#14B8A6] text-[#06201B]' : 'text-[#9CA3AF] hover:text-[#F5F7FA]',
              )}
              aria-pressed={pane === tab}
              onClick={() => setPane(tab)}
            >
              {tab === 'sale' ? t('landing.pos.navSale') : t('landing.pos.tabClose')}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[11px] font-semibold tracking-wide text-[#F2B33D]">{t('landing.pos.demoRate')}</p>
            <p className="font-mono text-sm font-medium tabular-nums text-[#F5F7FA]" data-numeric>
              {tp('landing.pos.rateValue', {
                rate: DEMO_BCV_RATE.toLocaleString('es-VE', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }),
              })}
            </p>
          </div>
          <CurrencyToggle value={currency} onChange={setCurrency} />
        </div>
      </div>

      <div
        className={cn(
          'grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]',
          pane !== 'sale' && 'hidden',
        )}
      >
        <div className="border-b border-white/[0.08] p-4 lg:border-r lg:border-b-0">
            <div className="mb-3 flex flex-wrap gap-2">
              <span className="rounded-full border border-[#14B8A6]/40 bg-[#132B2B] px-2.5 py-1 text-[11px] font-semibold text-[#5EEAD4]">
                {t('landing.pos.categoryFood')}
              </span>
              <span className="rounded-full border border-white/[0.08] bg-[#1D2128] px-2.5 py-1 text-[11px] font-semibold text-[#A1A8B3]">
                {t('landing.pos.categoryDrinks')}
              </span>
            </div>
            <div className="grid gap-2">
              {DEMO_PRODUCTS.map((product) => (
                <motion.button
                  key={product.id}
                  type="button"
                  onClick={() => addProduct(product.id)}
                  className="rounded-xl border border-white/[0.08] bg-[#1D2128] px-3 py-2.5 text-left"
                  whileTap={reduceMotion ? undefined : { transform: 'scale(0.98)' }}
                  transition={reduceMotion ? { duration: 0 } : { duration: 0.16, ease: LANDING_EASE }}
                  aria-label={tp('landing.pos.addProduct', { name: t(product.nameKey) })}
                >
                  <span className="flex items-start justify-between gap-3">
                    <span>
                      <span className="block text-sm font-semibold text-[#F5F7FA]">{t(product.nameKey)}</span>
                      <span className="mt-1 block text-[11px] text-[#9CA3AF]">{t(CATEGORY_KEYS[product.id])}</span>
                    </span>
                    <span className="text-right">
                      <span className="block font-mono text-xs tabular-nums text-[#F5F7FA]" data-numeric>
                        {formatDemoMoney(
                          currency === 'USD' ? product.priceUsd : product.priceUsd * DEMO_BCV_RATE,
                          currency,
                        )}
                      </span>
                      <span className="mt-1 block text-[11px] text-[#9CA3AF]">
                        {t('landing.pos.stock')} {product.stock}
                      </span>
                    </span>
                  </span>
                </motion.button>
              ))}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-[#9CA3AF]">{t('landing.pos.demoHint')}</p>
          </div>

          <div className="p-4">
            <p className="text-xs font-semibold tracking-wide text-[#14B8A6]">{t('landing.pos.cart')}</p>
            <ul className="mt-2 min-h-[7.5rem] space-y-2">
              <AnimatePresence initial={false}>
                {cart.map((line) => {
                  const product = productById(line.productId);
                  const lineUsd = product.priceUsd * line.quantity;
                  const lineVes = lineUsd * DEMO_BCV_RATE;
                  return (
                    <motion.li
                      key={line.productId}
                      initial={reduceMotion ? false : { opacity: 0, transform: 'translateX(16px)' }}
                      animate={{ opacity: 1, transform: 'translateX(0px)' }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateX(-12px)' }}
                      transition={{ duration: reduceMotion ? 0 : 0.2, ease: LANDING_EASE }}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="flex items-center gap-2 text-[#F5F7FA]">
                        <Package className="size-3.5 text-[#14B8A6]" aria-hidden />
                        {t(product.nameKey)}
                      </span>
                      <span className="text-right">
                        <span className="block font-mono text-xs tabular-nums text-[#F5F7FA]" data-numeric>
                          {formatDemoMoney(currency === 'USD' ? lineUsd : lineVes, currency)}
                        </span>
                        <span className="block text-[11px] text-[#9CA3AF]">
                          {tp('landing.pos.qty', { count: String(line.quantity) })}
                        </span>
                      </span>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>

            <dl className="mt-3 space-y-1.5 border-t border-white/[0.08] pt-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[#9CA3AF]">{t('landing.pos.subtotal')}</dt>
                <dd>
                  <AnimatedMoney
                    value={money(totals.subtotalUsd, totals.subtotalVes)}
                    currency={currency}
                    className="font-mono text-sm font-medium tabular-nums text-[#F5F7FA]"
                  />
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#9CA3AF]">{t('landing.pos.iva')}</dt>
                <dd>
                  <AnimatedMoney
                    value={money(totals.ivaUsd, totals.ivaVes)}
                    currency={currency}
                    className="font-mono text-sm font-medium tabular-nums text-[#F5F7FA]"
                  />
                </dd>
              </div>
              <div className="flex justify-between gap-3 font-heading text-base font-semibold">
                <dt className="text-[#F5F7FA]">{t('landing.pos.total')}</dt>
                <dd className="text-right">
                  <AnimatedMoney
                    value={money(totals.totalUsd, totals.totalVes)}
                    currency={currency}
                    className="font-mono tabular-nums text-[#5EEAD4]"
                  />
                  <p className="font-mono text-[11px] font-medium tabular-nums text-[#A1A8B3]" data-numeric>
                    {formatDemoMoney(secondary(totals.totalUsd, totals.totalVes), secondaryCurrency)}
                  </p>
                </dd>
              </div>
            </dl>

            <div className="mt-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#14B8A6]/40 bg-[#132B2B] px-2.5 py-1 text-xs font-semibold text-[#5EEAD4]">
                <CheckCircle2 className="size-3.5" aria-hidden />
                {t('landing.pos.cajaCuadrada')}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#1D2128] px-2.5 py-1 text-xs font-semibold text-[#A1A8B3]">
                {t('landing.pos.stockOk')}
              </span>
            </div>
          </div>
      </div>
      {pane === 'close' && (
        <div className="p-4">
          <p className="mb-3 text-sm font-semibold text-[#F5F7FA]">{t('landing.pos.closeTitle')}</p>
          <CashClosePreview />
        </div>
      )}
    </LandingCard>
  );
}
