import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReceiptDialog } from '../receipt-dialog';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
    locale: 'es',
  }),
}));

vi.mock('@/lib/sync/db', () => ({
  localDb: {
    companies: { orderBy: () => ({ first: vi.fn().mockResolvedValue(null) }) },
  },
}));

vi.mock('@/lib/api/api-client', () => ({
  default: { post: vi.fn() },
}));

describe('ReceiptDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows WhatsApp and print actions', () => {
    render(
      <ReceiptDialog
        open
        onClose={() => undefined}
        code="00042"
        items={[]}
        total={100}
        totalUsd={2}
        payments={[]}
        exchangeRate={50}
        saleId="00000000-0000-0000-0000-000000000001"
        customerPhone="04141234567"
      />,
    );

    expect(screen.getByRole('button', { name: 'pos.receipt.print' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'pos.receipt.whatsapp' })).toBeInTheDocument();
  });

  it('asks for a phone number when the sale has no customer phone', async () => {
    const user = userEvent.setup();
    render(
      <ReceiptDialog
        open
        onClose={() => undefined}
        code="00042"
        items={[]}
        total={100}
        totalUsd={2}
        payments={[]}
        exchangeRate={50}
        saleId="00000000-0000-0000-0000-000000000001"
      />,
    );

    await user.click(screen.getByRole('button', { name: 'pos.receipt.whatsapp' }));
    expect(screen.getByLabelText('pos.receipt.phoneLabel')).toBeInTheDocument();
  });
});
