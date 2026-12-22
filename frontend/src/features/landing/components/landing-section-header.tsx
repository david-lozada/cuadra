'use client';

import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { landingReveal } from '../lib/landing-motion';

export function LandingSectionHeader({
  eyebrow,
  title,
  subtitle,
  align = 'left',
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  align?: 'left' | 'center';
}) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      className={cn('mb-10 max-w-xl', align === 'center' && 'mx-auto text-center')}
      {...landingReveal(reduceMotion)}
    >
      <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-[#14B8A6] uppercase">
        {eyebrow}
      </p>
      <h2 className="font-heading text-3xl font-semibold tracking-tight text-[#F5F7FA]">{title}</h2>
      <p className="mt-3 text-[#9CA3AF]">{subtitle}</p>
    </motion.div>
  );
}
