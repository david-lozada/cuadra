import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BcvRatePill } from '../bcv-rate-pill';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
  }),
}));

const useLatestBcvRate = vi.fn();

vi.mock('../use-latest-bcv-rate', () => ({
  useLatestBcvRate: () => useLatestBcvRate(),
}));

describe('BcvRatePill', () => {
  it('hides when the backend has no BCV rate', () => {
    useLatestBcvRate.mockReturnValue({ rate: null, previousRate: null, isLoading: false });
    const { container } = render(<BcvRatePill />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the live rate from the exchange-rate hook', () => {
    useLatestBcvRate.mockReturnValue({
      rate: 112.45,
      previousRate: 112.11,
      isLoading: false,
    });
    render(<BcvRatePill />);
    expect(screen.getByText('shell.bcv')).toBeInTheDocument();
    expect(screen.getByText('Bs. 112,45')).toBeInTheDocument();
    expect(screen.getByText('+0,3%')).toBeInTheDocument();
  });
});
