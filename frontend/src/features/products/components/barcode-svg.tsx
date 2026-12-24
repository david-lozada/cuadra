'use client';

import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { canEncodeBarcode, detectBarcodeFormat } from '@/features/products/lib/barcode';
import { cn } from '@/lib/utils';

interface BarcodeSvgProps {
  value: string;
  displayValue?: boolean;
  height?: number;
  className?: string;
  fallbackLabel?: string;
}

export function BarcodeSvg({
  value,
  displayValue = true,
  height = 42,
  className,
  fallbackLabel,
}: BarcodeSvgProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const trimmed = value.trim();
  const format = detectBarcodeFormat(trimmed);
  const encodable = canEncodeBarcode(trimmed);

  useEffect(() => {
    const node = svgRef.current;
    if (!node || !encodable) return;
    try {
      JsBarcode(node, trimmed, {
        format,
        displayValue,
        height,
        margin: 0,
        background: '#ffffff',
        lineColor: '#111111',
        fontSize: 12,
        textMargin: 2,
        width: format === 'EAN13' ? 1.6 : 1.4,
      });
    } catch {
      node.replaceChildren();
    }
  }, [trimmed, format, displayValue, height, encodable]);

  if (!encodable) {
    return (
      <div
        className={cn(
          'grid min-h-10 place-items-center rounded-md border border-dashed border-border bg-white px-2 py-2 text-center font-mono text-[11px] text-neutral-500',
          className,
        )}
        data-testid="barcode-fallback"
      >
        {fallbackLabel || trimmed || '—'}
      </div>
    );
  }

  return (
    <svg
      ref={svgRef}
      role="img"
      aria-label={trimmed}
      data-testid="barcode-svg"
      data-format={format}
      className={cn('h-auto max-w-full bg-white', className)}
    />
  );
}
