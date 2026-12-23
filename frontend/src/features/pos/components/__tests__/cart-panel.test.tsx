import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CartPanel } from '../cart-panel';
import { PaymentMethod, type CartItem } from '../../models/pos.model';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string, p: Record<string, string>) => `${k}:${Object.values(p).join(',')}`,
  }),
}));

vi.mock('@/features/settings/payments/hooks/use-payment-accounts', () => ({
  useActivePaymentAccounts: () => ({ data: [], isError: false }),
}));

const items: CartItem[] = [
  {
    productId: 'p1',
    name: 'Arroz Mary Premium',
    quantity: 3,
    unitPrice: 168.5,
    unitPriceUsd: 1.5,
    subtotal: 505.5,
    subtotalUsd: 4.5,
    taxName: 'IVA',
    taxPercentage: 16,
    taxAmount: 80.88,
    taxAmountUsd: 0.72,
  },
];

const baseProps = {
  items,
  onUpdateQuantity: vi.fn(),
  onRemove: vi.fn(),
  onClear: vi.fn(),
  onPark: vi.fn(),
  total: 505.5,
  totalUsd: 4.5,
  totalTax: 80.88,
  totalTaxUsd: 0.72,
  exchangeRate: 112.45,
  withholdingPercentage: null,
  withholdingAmount: 0,
  netToCollect: 586.38,
  netToCollectUsd: 5.22,
  customerSlot: <div>customer-slot</div>,
  onFastCheckout: vi.fn(),
  onOpenMixedPayment: vi.fn(),
};

describe('CartPanel', () => {
  it('shows subtotal, IVA, and total from POS calculation fields', () => {
    render(<CartPanel {...baseProps} />);

    expect(screen.getByText('pos.cart.subtotal')).toBeInTheDocument();
    expect(screen.getAllByText('Bs. 505,50').length).toBeGreaterThan(0);
    expect(screen.getByText('pos.cart.taxRate:16')).toBeInTheDocument();
    expect(screen.getByText('Bs. 80,88')).toBeInTheDocument();
    expect(screen.getAllByText('Bs. 586,38').length).toBeGreaterThan(0);
  });

  it('submits a cash VES payload compatible with the backend enum', async () => {
    const onFastCheckout = vi.fn();
    const user = userEvent.setup();
    render(<CartPanel {...baseProps} onFastCheckout={onFastCheckout} />);

    await user.click(screen.getByRole('button', { name: /pos.payment.cashVes/i }));
    const received = screen.getByLabelText('pos.payment.amountReceived');
    await user.clear(received);
    await user.type(received, '600');
    expect(screen.getByText('Bs. 13,62')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /pos.payment.checkout/i }));
    expect(onFastCheckout).toHaveBeenCalledWith([
      { method: PaymentMethod.Cash, amount: 586.38, currency: 'VES' },
    ]);
  });

  it('blocks checkout when there is no open cash register session', async () => {
    const onFastCheckout = vi.fn();
    const onOpenRegister = vi.fn();
    const user = userEvent.setup();
    render(
      <CartPanel
        {...baseProps}
        onFastCheckout={onFastCheckout}
        checkoutDisabled
        checkoutDisabledReason="pos.payment.needOpenRegister"
        onOpenRegister={onOpenRegister}
      />,
    );

    expect(screen.getByRole('button', { name: /pos.payment.checkout/i })).toBeDisabled();
    expect(screen.getByText('pos.payment.needOpenRegister')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'registerSession.openCaja' }));
    expect(onOpenRegister).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: /pos.payment.checkout/i }));
    expect(onFastCheckout).not.toHaveBeenCalled();
  });

  it('opens mixed payment when the cashier needs extra methods', async () => {
    const onOpenMixedPayment = vi.fn();
    const user = userEvent.setup();
    render(<CartPanel {...baseProps} onOpenMixedPayment={onOpenMixedPayment} />);

    await user.click(screen.getByRole('button', { name: 'pos.payment.moreMethods' }));
    expect(onOpenMixedPayment).toHaveBeenCalledTimes(1);
  });

  async function submitInsufficientCash(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: /pos.payment.cashVes/i }));
    const received = screen.getByLabelText('pos.payment.amountReceived');
    await user.clear(received);
    await user.type(received, '100');
    await user.click(screen.getByRole('button', { name: /pos.payment.checkout/i }));
    expect(screen.getByText('pos.payment.insufficientCash')).toBeInTheDocument();
  }

  it('shows insufficient cash on submit and hides it when switching to Pago Móvil', async () => {
    const onFastCheckout = vi.fn();
    const user = userEvent.setup();
    render(<CartPanel {...baseProps} onFastCheckout={onFastCheckout} />);

    await submitInsufficientCash(user);
    expect(onFastCheckout).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /pos.payment.pagoMovil/i }));
    expect(screen.queryByText('pos.payment.insufficientCash')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('pos.payment.amountReceived')).not.toBeInTheDocument();
  });

  it('hides insufficient cash immediately when switching to card', async () => {
    const user = userEvent.setup();
    render(<CartPanel {...baseProps} />);

    await submitInsufficientCash(user);

    await user.click(screen.getByRole('button', { name: /pos.payment.cardPoint/i }));
    expect(screen.queryByText('pos.payment.insufficientCash')).not.toBeInTheDocument();
  });

  it('hides insufficient cash when the amount received is edited', async () => {
    const user = userEvent.setup();
    render(<CartPanel {...baseProps} />);

    await submitInsufficientCash(user);

    const received = screen.getByLabelText('pos.payment.amountReceived');
    await user.type(received, '0');
    expect(screen.queryByText('pos.payment.insufficientCash')).not.toBeInTheDocument();
  });

  it('hides insufficient cash when cart items or the total change', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CartPanel {...baseProps} />);

    await submitInsufficientCash(user);

    const updatedItems: CartItem[] = [
      {
        ...items[0],
        quantity: 2,
        subtotal: 337,
        subtotalUsd: 3,
        taxAmount: 53.92,
        taxAmountUsd: 0.48,
      },
    ];
    rerender(
      <CartPanel
        {...baseProps}
        items={updatedItems}
        total={337}
        totalUsd={3}
        totalTax={53.92}
        totalTaxUsd={0.48}
        netToCollect={390.92}
        netToCollectUsd={3.48}
      />,
    );

    expect(screen.queryByText('pos.payment.insufficientCash')).not.toBeInTheDocument();
  });
});
