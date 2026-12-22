import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n';
import { CashClosePreview } from '../cash-close-preview';

describe('CashClosePreview', () => {
  it('replays the guided cash-close check-off into a balanced banner', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <CashClosePreview />
      </I18nProvider>,
    );

    expect(screen.getByText('Efectivo Bs')).toBeInTheDocument();
    expect(screen.getByText('Efectivo USD')).toBeInTheDocument();
    expect(screen.getByText('Pago Móvil')).toBeInTheDocument();
    expect(screen.getByText('Punto de venta')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /repetir cierre/i }));

    expect(await screen.findByText(/caja cuadrada · sin diferencias/i)).toBeInTheDocument();
  });
});
