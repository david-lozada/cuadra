'use client';

import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

export type CuadraLogoVariant = 'mark' | 'full';
export type CuadraLogoTheme = 'auto' | 'dark' | 'light';

export interface CuadraLogoProps {
  variant?: CuadraLogoVariant;
  size?: number;
  theme?: CuadraLogoTheme;
  mono?: boolean;
  showTagline?: boolean;
  className?: string;
}

const L_PATH =
  'M10 2H24A5 5 0 0 1 29 7V32A3 3 0 0 0 32 35H57A5 5 0 0 1 62 40V54A8 8 0 0 1 54 62H10A8 8 0 0 1 2 54V10A8 8 0 0 1 10 2Z';

const TEAL = '#14B8A6';
const OBSIDIAN = '#0B0F14';

function lBlockFill(theme: CuadraLogoTheme, mono: boolean): string | undefined {
  if (mono) {
    if (theme === 'dark') return '#FFFFFF';
    if (theme === 'light') return OBSIDIAN;
    return 'currentColor';
  }
  if (theme === 'dark') return '#FFFFFF';
  if (theme === 'light') return OBSIDIAN;
  return undefined;
}

function pieceFill(mono: boolean, theme: CuadraLogoTheme): string {
  if (!mono) return TEAL;
  if (theme === 'dark') return '#FFFFFF';
  if (theme === 'light') return OBSIDIAN;
  return 'currentColor';
}

function wordmarkClass(theme: CuadraLogoTheme, mono: boolean): string {
  if (mono) {
    if (theme === 'dark') return 'text-white';
    if (theme === 'light') return 'text-[#0B0F14]';
    return 'text-current';
  }
  if (theme === 'dark') return 'text-white';
  if (theme === 'light') return 'text-[#0B0F14]';
  return 'text-[#0B0F14] dark:text-white';
}

export function CuadraLogo({
  variant = 'full',
  size = 28,
  theme = 'auto',
  mono = false,
  showTagline = false,
  className,
}: CuadraLogoProps) {
  const { t } = useI18n();
  const lFill = lBlockFill(theme, mono);
  const notchFill = pieceFill(mono, theme);
  const wordSize = Math.max(13, Math.round(size * 0.68));
  const gap = Math.max(8, Math.round(size * 0.32));

  return (
    <span
      className={cn('inline-flex items-center', className)}
      style={{ gap }}
      data-theme={theme}
      data-variant={variant}
      data-mono={mono ? 'true' : 'false'}
    >
      <span
        role="img"
        aria-label="Cuadra"
        className="inline-flex items-center"
        style={{ gap }}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <title>Cuadra</title>
          <path
            d={L_PATH}
            fill={lFill}
            fillOpacity={mono ? 0.45 : 1}
            className={cn(
              !lFill && (mono ? 'fill-current' : 'fill-[#0B0F14] dark:fill-white'),
            )}
          />
          <rect
            x="35"
            y="2"
            width="27"
            height="27"
            rx="6"
            fill={notchFill}
            className={cn(mono && theme === 'auto' && 'fill-current')}
          />
        </svg>
        {variant === 'full' && (
          <span
            aria-hidden="true"
            className={cn(
              'font-semibold leading-none tracking-[-0.02em]',
              wordmarkClass(theme, mono),
            )}
            style={{
              fontFamily: "var(--font-brand), 'Space Grotesk', sans-serif",
              fontSize: wordSize,
            }}
          >
            Cuadra
          </span>
        )}
      </span>
      {showTagline && (
        <span className="text-xs font-medium tracking-tight text-muted-foreground">
          {t('common.slogan')}
        </span>
      )}
    </span>
  );
}
