import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n';
import LandingPage from '../landing-page';

const { routerPush } = vi.hoisted(() => ({ routerPush: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: routerPush }),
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

afterEach(() => {
  routerPush.mockReset();
  vi.useRealTimers();
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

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
    expect(loginLinks.length).toBeGreaterThan(0);
    loginLinks.forEach((link) => expect(link).toHaveAttribute('href', '/login'));
    const animatedEntrar = loginLinks.filter((link) =>
      link.classList.contains('landing-btn-entrar'),
    );
    expect(animatedEntrar.length).toBeGreaterThan(0);
    animatedEntrar.forEach((link) => {
      expect(link.className).toContain('landing-btn-entrar');
      expect(link.className).toContain('inline-flex');
      expect(link.className).toContain('items-center');
      expect(link.className).toContain('justify-center');
    });
    expect(screen.queryByRole('link', { name: 'Probar 14 días gratis' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Probar 14 días gratis' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver cómo funciona' })).toHaveAttribute(
      'href',
      '#como-funciona',
    );
    expect(screen.getAllByRole('button', { name: '¿Cómo obtengo acceso?' }).length).toBeGreaterThan(
      0,
    );
  });

  it('opens an accessible access dialog that explains admin-authorized onboarding', async () => {
    const user = userEvent.setup();
    renderLanding();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: '¿Cómo obtengo acceso?' })[0]);

    const dialog = screen.getByRole('dialog', { name: '¿Cómo obtengo acceso?' });
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByText(
        'El registro en Cuadra es solo por autorización de un administrador. No hay auto-registro abierto.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Un SuperAdmin crea y configura tu organización, y te envía o autoriza las credenciales iniciales o el enlace de invitación.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Cuando tu organización esté activa, entra directamente con Entrar.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Entrar' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Ir a Entrar' })).toHaveClass('landing-btn-entrar');

    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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

  it('shows the paid four-tier ladder, unified Entrar CTA, and annual toggle', async () => {
    const user = userEvent.setup();
    renderLanding();

    expect(screen.getByText('Básico')).toBeInTheDocument();
    expect(screen.getByText('Negocio')).toBeInTheDocument();
    expect(screen.getByText('Profesional')).toBeInTheDocument();
    expect(screen.getByText('Empresarial')).toBeInTheDocument();
    expect(screen.getByText('Dashboard, punto de venta y 1 caja')).toBeInTheDocument();
    expect(screen.getByText('Todo lo de Básico y hasta 3 cajas')).toBeInTheDocument();
    expect(screen.getByText('Todo lo de Negocio y cajas ilimitadas')).toBeInTheDocument();
    expect(screen.getByText('Todo lo de Profesional, con cajas ilimitadas')).toBeInTheDocument();
    expect(screen.getByText('$12')).toBeInTheDocument();
    expect(screen.getByText('$29')).toBeInTheDocument();
    expect(screen.getByText('$59')).toBeInTheDocument();
    expect(screen.getByText(/\$149/)).toBeInTheDocument();
    expect(screen.queryByText('$0')).not.toBeInTheDocument();
    expect(screen.queryByText('Free')).not.toBeInTheDocument();
    expect(screen.getByText('14 días de prueba gratis en todos los planes.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Anual · 2 meses gratis' }));
    expect(screen.getByText('$120')).toBeInTheDocument();
    expect(screen.getByText('$290')).toBeInTheDocument();
    expect(screen.getByText('$590')).toBeInTheDocument();
    expect(screen.getByText('$1,490')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Preguntas frecuentes' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '¿Cuánto cuesta?' }));
    expect(
      screen.getByText(
        'Todos los planes son de pago. Básico cuesta $12/mes o $120/año, Negocio $29/$290, Profesional $59/$590 y Empresarial desde $149/$1.490. Las organizaciones nuevas tienen 14 días de prueba gratis. El cobro anual incluye 2 meses gratis.',
      ),
    ).toBeInTheDocument();
  });

  it('closes with the matte CTA and keeps footer links', () => {
    renderLanding();

    expect(
      screen.getByRole('heading', { name: 'Haz que tu negocio cuadre todos los días.' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Entra con el acceso de tu organización y lleva caja, inventario y cuentas en el mismo lugar.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Entrar' }).length).toBeGreaterThan(0);
    expect(screen.queryByText('Probar 14 días gratis')).not.toBeInTheDocument();
  });

  it('presses Entrar briefly before navigating to login', async () => {
    vi.useFakeTimers();
    renderLanding();

    fireEvent.click(screen.getAllByRole('link', { name: 'Entrar' })[0]);
    expect(routerPush).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(120);
    expect(routerPush).toHaveBeenCalledWith('/login');
  });

  it('navigates Entrar immediately when reduced motion is preferred', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;

    renderLanding();
    fireEvent.click(screen.getAllByRole('link', { name: 'Entrar' })[0]);
    expect(routerPush).toHaveBeenCalledWith('/login');

    window.matchMedia = originalMatchMedia;
  });
});
