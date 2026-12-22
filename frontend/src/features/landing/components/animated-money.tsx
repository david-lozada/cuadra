'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { formatDemoMoney, type DemoCurrency } from '../lib/landing-demo';

export function AnimatedMoney({
  value,
  currency,
  className,
}: {
  value: number;
  currency: DemoCurrency;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);
  const currencyRef = useRef(currency);

  useEffect(() => {
    shownRef.current = shown;
  }, [shown]);

  useEffect(() => {
    if (reduceMotion || currencyRef.current !== currency) {
      currencyRef.current = currency;
      shownRef.current = value;
      setShown(value);
      return;
    }

    const from = shownRef.current;
    const start = performance.now();
    const duration = 420;
    let frame = 0;

    const tick = () => {
      const progress = Math.min(1, Math.max(0, (performance.now() - start) / duration));
      const eased = 1 - (1 - progress) ** 3;
      const next = from + (value - from) * eased;
      shownRef.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    const settle = window.setTimeout(() => {
      shownRef.current = value;
      setShown(value);
    }, duration + 40);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
    };
  }, [value, currency, reduceMotion]);

  return (
    <span className={className} data-numeric>
      {formatDemoMoney(shown, currency)}
    </span>
  );
}
