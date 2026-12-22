import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { I18nProvider } from '@/i18n';
import { CuadraLogo } from '../cuadra-logo';

function renderLogo(ui: ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

describe('CuadraLogo', () => {
  it('renders the mark variant with an accessible Cuadra name and no wordmark', () => {
    renderLogo(<CuadraLogo variant="mark" />);

    expect(screen.getByRole('img', { name: 'Cuadra' })).toBeInTheDocument();
    expect(screen.queryByText('Cuadra', { selector: 'span' })).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Cuadra' }).closest('[data-variant]')).toHaveAttribute(
      'data-variant',
      'mark',
    );
  });

  it('renders the full lockup with the Cuadra wordmark by default', () => {
    renderLogo(<CuadraLogo />);

    expect(screen.getByRole('img', { name: 'Cuadra' })).toBeInTheDocument();
    expect(screen.getByText('Cuadra', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('Cuadra', { selector: 'span' }).closest('[data-variant]')).toHaveAttribute(
      'data-variant',
      'full',
    );
  });

  it('applies dark, light, and auto theme tokens', () => {
    const { rerender } = renderLogo(<CuadraLogo theme="dark" variant="mark" />);
    const darkRoot = screen.getByRole('img', { name: 'Cuadra' }).parentElement;
    expect(darkRoot).toHaveAttribute('data-theme', 'dark');
    expect(darkRoot?.querySelector('path')).toHaveAttribute('fill', '#FFFFFF');
    expect(darkRoot?.querySelector('rect')).toHaveAttribute('fill', '#14B8A6');

    rerender(
      <I18nProvider>
        <CuadraLogo theme="light" variant="mark" />
      </I18nProvider>,
    );
    const lightRoot = screen.getByRole('img', { name: 'Cuadra' }).parentElement;
    expect(lightRoot).toHaveAttribute('data-theme', 'light');
    expect(lightRoot?.querySelector('path')).toHaveAttribute('fill', '#0B0F14');
    expect(lightRoot?.querySelector('rect')).toHaveAttribute('fill', '#14B8A6');

    rerender(
      <I18nProvider>
        <CuadraLogo theme="auto" variant="mark" />
      </I18nProvider>,
    );
    const autoRoot = screen.getByRole('img', { name: 'Cuadra' }).parentElement;
    expect(autoRoot).toHaveAttribute('data-theme', 'auto');
    expect(autoRoot?.querySelector('path')?.getAttribute('class')).toContain('dark:fill-white');
  });

  it('renders monochrome marks with a quieter L-block and solid notch', () => {
    renderLogo(<CuadraLogo variant="mark" theme="dark" mono />);

    const root = screen.getByRole('img', { name: 'Cuadra' }).parentElement;
    expect(root).toHaveAttribute('data-mono', 'true');
    expect(root?.querySelector('path')).toHaveAttribute('fill-opacity', '0.45');
    expect(root?.querySelector('rect')).toHaveAttribute('fill', '#FFFFFF');
  });

  it('exposes the SVG title and optional tagline', () => {
    renderLogo(<CuadraLogo showTagline />);

    expect(screen.getByTitle('Cuadra')).toBeInTheDocument();
    expect(screen.getByText('Control total. Cero estrés. Todo Cuadra.')).toBeInTheDocument();
  });
});
