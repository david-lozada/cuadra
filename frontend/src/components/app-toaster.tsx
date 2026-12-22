'use client';

import { useMemo } from 'react';
import { useTheme } from 'next-themes';
import { Toaster, type SileoOptions } from 'sileo';

/** Obsidian Night Shift card surface — Sileo paints this as the SVG pill fill. */
const DARK_TOAST_OPTIONS: Partial<SileoOptions> = {
  fill: '#1c2229',
  styles: {
    description: 'text-[#e6edf3]!',
  },
};

const LIGHT_TOAST_OPTIONS: Partial<SileoOptions> = {
  fill: '#ffffff',
  styles: {
    description: 'text-[#14181d]!',
  },
};

/**
 * Global Sileo viewport. Omit Sileo's `theme` prop: in 0.1.5, `theme="dark"`
 * inverts the pill fill to near-white (`#f2f2f2`) for contrast on dark pages.
 */
export function AppToaster() {
  const { forcedTheme, resolvedTheme } = useTheme();
  const theme = forcedTheme ?? resolvedTheme ?? 'dark';
  const options = useMemo(
    () => (theme === 'light' ? LIGHT_TOAST_OPTIONS : DARK_TOAST_OPTIONS),
    [theme],
  );

  return <Toaster position="top-right" options={options} />;
}
