import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n';
import LandingPage from '../landing-page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({
    isAuthenticated: false,
    isLoading: false,
    user: null,
    organizations: [],
  }),
}));

function renderLanding() {
  return render(
    <I18nProvider>
      <LandingPage />
    </I18nProvider>,
  );
}

describe('LandingPage redesign', () => {
  it('renders the official slogan, nav anchors, and existing auth routes', () => {
    renderLanding();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Control total. Cero estrés. Todo cuadra.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Todo cuadra.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Vende en dólares y bolívares con la tasa BCV del día, controla tu stock y cierra la caja sin sorpresas.',
      ),
    ).toBeInTheDocument();

    expect(screen.getAllByRole('link', { name: 'Producto' })[0]).toHaveAttribute('href', '#producto');
    expect(screen.getAllByRole('link', { name: 'Cómo funciona' })[0]).toHaveAttribute(
      'href',
      '#como-funciona',
    );
    expect(screen.getAllByRole('link', { name: 'Precios' })[0]).toHaveAttribute('href', '#precios');
    expect(screen.getAllByRole('link', { name: 'FAQ' })[0]).toHaveAttribute('href', '#faq');

    const loginLinks = screen.getAllByRole('link', { name: 'Entrar' });
    expect(loginLinks[0]).toHaveAttribute('href', '/login');
    const startLinks = screen.getAllByRole('link', { name: 'Empezar gratis' });
    expect(startLinks.length).toBeGreaterThan(0);
    startLinks.forEach((link) => expect(link).toHaveAttribute('href', '/login'));
    expect(screen.getByRole('link', { name: 'Ver cómo funciona' })).toHaveAttribute(
      'href',
      '#como-funciona',
    );
  });

  it('shows the four-step flow, bento features, day story, and honest trust strip', () => {
    renderLanding();

    expect(screen.getByRole('heading', { name: 'Cómo funciona Cuadra' })).toBeInTheDocument();
    expect(screen.getByText('Tasa BCV')).toBeInTheDocument();
    expect(screen.getByText('Catálogo e inventario')).toBeInTheDocument();
    expect(screen.getAllByText('Punto de venta').length).toBeGreaterThan(0);
    expect(screen.getByText('Cierre y reportes')).toBeInTheDocument();

    expect(screen.getByText('Doble moneda y tasa BCV')).toBeInTheDocument();
    expect(screen.getByText('Punto de venta rápido y offline-first')).toBeInTheDocument();
    expect(screen.getByText('Control de inventario y stock bajo')).toBeInTheDocument();
    expect(screen.getByText('Cierre de caja guiado')).toBeInTheDocument();
    expect(screen.getByText('Reportes claros y ganancia real')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Un día con Cuadra' })).toBeInTheDocument();
    expect(screen.getByText('7:30 am')).toBeInTheDocument();
    expect(screen.getByText('12:15 pm')).toBeInTheDocument();
    expect(screen.getByText('4:00 pm')).toBeInTheDocument();
    expect(screen.getByText('8:00 pm')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Confianza y respaldo' })).toBeInTheDocument();
    expect(screen.queryByText(/placeholders hasta validación/i)).not.toBeInTheDocument();
    expect(screen.queryByText('María G.')).not.toBeInTheDocument();
  });

  it('preserves current plan pricing and FAQ copy', async () => {
    const user = userEvent.setup();
    renderLanding();

    expect(screen.getByText('Free')).toBeInTheDocument();
    expect(screen.getByText('$0')).toBeInTheDocument();
    expect(screen.getAllByText('Por definir').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Professional')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Preguntas frecuentes' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '¿Cuánto cuesta?' }));
    expect(
      screen.getByText(
        'Hay un plan Free para empezar. Starter y Professional tendrán precios en USD publicados al cerrar el soft launch.',
      ),
    ).toBeInTheDocument();
  });

  it('closes with the matte CTA and keeps footer links', () => {
    renderLanding();

    expect(
      screen.getByRole('heading', { name: 'Haz que tu negocio cuadre todos los días.' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });
});
