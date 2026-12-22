export const LANDING_EASE = [0.22, 1, 0.36, 1] as const;

export const LANDING_SPRING = { type: 'spring' as const, stiffness: 260, damping: 22 };

export const LANDING_VIEWPORT = { once: true, amount: 0.28 } as const;

export const LANDING_STAGGER = 0.07;

export function landingReveal(reduceMotion: boolean | null, delay = 0) {
  if (reduceMotion) {
    return {
      initial: false as const,
      animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
      transition: { duration: 0 },
    };
  }

  return {
    initial: { opacity: 0, y: 22, filter: 'blur(8px)' },
    whileInView: { opacity: 1, y: 0, filter: 'blur(0px)' },
    viewport: LANDING_VIEWPORT,
    transition: { duration: 0.58, delay, ease: LANDING_EASE },
  };
}

export function landingEnter(reduceMotion: boolean | null, delay = 0) {
  if (reduceMotion) {
    return {
      initial: false as const,
      animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
      transition: { duration: 0 },
    };
  }

  return {
    initial: { opacity: 0, y: 18, filter: 'blur(8px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    transition: { duration: 0.58, delay, ease: LANDING_EASE },
  };
}
