'use client';

import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, Package } from 'lucide-react';
import { useI18n } from '@/i18n';
import { LandingCard } from './landing-card';
import { AnimatedMoney } from './animated-money';
import { CurrencyToggle } from './currency-toggle';
import {
  DEMO_BCV_RATE,
  DEMO_PRODUCTS,
  addDemoProduct,
  cartTotals,
  formatDemoMoney,
  productById,
  type DemoCartLine,
  type DemoCurrency,
  type DemoProductId,
} from '../lib/landing-demo';
import { LANDING_EASE, LANDING_SPRING } from '../lib/landing-motion';

export function LivePosPreview() {
  const { t, tp } = useI18n();
  const reduceMotion = useReducedMotion();
  const [currency, setCurrency] = useState<DemoCurrency>('USD');
  const [cart, setCart] = useState<DemoCartLine[]>([]);
  const totals = useMemo(() => cartTotals(cart, DEMO_BCV_RATE), [cart]);

  const money = (usd: number, ves: number) => (currency === 'USD' ? usd : ves);

  const addProduct = (productId: DemoProductId) => {
    setCart((current) => addDemoProduct(current, productId));
  };

  return (
    <LandingCard className="overflow-hidden p-4 sm:p-5" aria-label={t('landing.pos.previewLabel')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#0F766E]">{t('landing.pos.demoRate')}</p>
          <p className="mt-1 font-heading text-lg font-extrabold tabular-nums text-[#14201E]">
            {tp('landing.pos.rateValue', {
              rate: DEMO_BCV_RATE.toLocaleString('es-VE', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }),
            })}
          </p>
          <p className="mt-1 max-w-[16rem] text-xs leading-relaxed text-[#5B6764]">
            {t('landing.pos.demoHint')}
          </p>
        </div>
        <CurrencyToggle value={currency} onChange={setCurrency} />
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {DEMO_PRODUCTS.map((product) => (
          <motion.button
            key={product.id}
            type="button"
            onClick={() => addProduct(product.id)}
            className="rounded-xl border border-[#E7E0D4] bg-[#FBF8F2] px-3 py-2.5 text-left"
            whileHover={reduceMotion ? undefined : { y: -2 }}
            whileTap={reduceMotion ? undefined : { scale: 0.98 }}
            transition={LANDING_SPRING}
            aria-label={tp('landing.pos.addProduct', { name: t(product.nameKey) })}
          >
            <span className="block text-sm font-semibold text-[#14201E]">{t(product.nameKey)}</span>
            <span className="mt-1 block text-xs tabular-nums text-[#5B6764]">
              {formatDemoMoney(
                currency === 'USD' ? product.priceUsd : product.priceUsd * DEMO_BCV_RATE,
                currency,
              )}
            </span>
          </motion.button>
        ))}
      </div>

      <div className="mt-4 rounded-xl border border-[#E7E0D4] bg-[#FBF8F2] p-3">
        <p className="text-xs font-semibold text-[#5B6764]">{t('landing.pos.cart')}</p>
        <ul className="mt-2 min-h-[4.5rem] space-y-2">
          <AnimatePresence initial={false}>
            {cart.length === 0 ? (
              <motion.li
                key="empty"
                className="text-sm text-[#5B6764]"
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                {t('landing.pos.emptyCart')}
              </motion.li>
            ) : (
              cart.map((line) => {
                const product = productById(line.productId);
                return (
                  <motion.li
                    key={line.productId}
                    layout={!reduceMotion}
                    initial={reduceMotion ? false : { opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -12 }}
                    transition={{ duration: reduceMotion ? 0 : 0.45, ease: LANDING_EASE }}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="flex items-center gap-2 text-[#14201E]">
                      <Package className="size-3.5 text-[#0F766E]" aria-hidden />
                      {t(product.nameKey)}
                    </span>
                    <span className="tabular-nums text-[#5B6764]">
                      {tp('landing.pos.qty', { count: String(line.quantity) })}
                    </span>
                  </motion.li>
                );
              })
            )}
          </AnimatePresence>
        </ul>

        <dl className="mt-3 space-y-1.5 border-t border-[#E7E0D4] pt-3 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-[#5B6764]">{t('landing.pos.subtotal')}</dt>
            <dd>
              <AnimatedMoney
                value={money(totals.subtotalUsd, totals.subtotalVes)}
                currency={currency}
                className="font-medium tabular-nums text-[#14201E]"
              />
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[#5B6764]">{t('landing.pos.iva')}</dt>
            <dd>
              <AnimatedMoney
                value={money(totals.ivaUsd, totals.ivaVes)}
                currency={currency}
                className="font-medium tabular-nums text-[#14201E]"
              />
            </dd>
          </div>
          <div className="flex justify-between gap-3 font-heading text-base font-extrabold">
            <dt>{t('landing.pos.total')}</dt>
            <dd>
              <AnimatedMoney
                value={money(totals.totalUsd, totals.totalVes)}
                currency={currency}
                className="tabular-nums text-[#0F766E]"
              />
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#15803D]/10 px-2.5 py-1 text-xs font-semibold text-[#15803D]">
          <CheckCircle2 className="size-3.5" aria-hidden />
          {t('landing.pos.cajaCuadrada')}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E]/10 px-2.5 py-1 text-xs font-semibold text-[#0F766E]">
          {t('landing.pos.stockOk')}
        </span>
      </div>
    </LandingCard>
  );
}
