import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BarcodeSvg } from '@/features/products/components/barcode-svg';

vi.mock('@/i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, tp: (k: string) => k, locale: 'es' }),
}));

describe('BarcodeSvg', () => {
  it('renders EAN-13 for a valid 13-digit code', () => {
    render(<BarcodeSvg value="5901234123457" />);
    expect(screen.getByTestId('barcode-svg')).toHaveAttribute('data-format', 'EAN13');
  });

  it('falls back to CODE128 for alphanumeric SKUs', () => {
    render(<BarcodeSvg value="PROD-001" />);
    expect(screen.getByTestId('barcode-svg')).toHaveAttribute('data-format', 'CODE128');
  });

  it('shows a graceful fallback when the code is empty', () => {
    render(<BarcodeSvg value="" fallbackLabel="empty" />);
    expect(screen.getByTestId('barcode-fallback')).toHaveTextContent('empty');
  });
});
