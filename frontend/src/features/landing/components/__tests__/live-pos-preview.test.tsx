import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n';
import { LivePosPreview } from '../live-pos-preview';

function renderPreview() {
  return render(
    <I18nProvider>
      <LivePosPreview />
    </I18nProvider>,
  );
}

describe('LivePosPreview', () => {
  it('labels the BCV rate as example data and shows a realistic seeded ticket', () => {
    renderPreview();

    expect(screen.getByText(/tasa de ejemplo/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /harina pan/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /café 500 g/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /aceite 1l/i })).toBeInTheDocument();
    expect(screen.getByText(/cuadrado/i)).toBeInTheDocument();
    expect(screen.getByText(/caja cuadrada/i)).toBeInTheDocument();
    expect(screen.getByText(/stock al día/i)).toBeInTheDocument();
    expect(screen.getAllByText('Harina PAN').length).toBeGreaterThan(0);
    expect(screen.getByText('$12,41')).toBeInTheDocument();
  });

  it('adds a sample product and updates subtotal, IVA 16%, and totals', async () => {
    const user = userEvent.setup();
    renderPreview();

    await user.click(screen.getByRole('button', { name: /harina pan/i }));

    expect(screen.getByText(/subtotal/i)).toBeInTheDocument();
    expect(screen.getByText(/iva 16%/i)).toBeInTheDocument();
    expect(await screen.findByText('$11,90')).toBeInTheDocument();
    expect(await screen.findByText('$1,90')).toBeInTheDocument();
    expect(await screen.findByText('$13,80')).toBeInTheDocument();
  });

  it('toggles the preview between USD and bolívares', async () => {
    const user = userEvent.setup();
    renderPreview();

    await user.click(screen.getByRole('button', { name: /harina pan/i }));
    await user.click(screen.getByRole('button', { name: /bs, mostrar montos en bolívares/i }));

    expect(screen.getAllByText(/Bs\./).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('Bs. 1.338,16')).length).toBeGreaterThan(0);
    expect(await screen.findByText('Bs. 1.551,81')).toBeInTheDocument();
  });
});
