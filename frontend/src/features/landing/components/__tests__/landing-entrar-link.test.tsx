import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LandingEntrarLink } from '../landing-entrar-link';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('motion/react', () => ({
  useReducedMotion: () => false,
}));

describe('LandingEntrarLink', () => {
  it('renders as an inline-flex entrar control so transform scale can apply', () => {
    render(<LandingEntrarLink>Entrar</LandingEntrarLink>);

    const link = screen.getByRole('link', { name: 'Entrar' });
    expect(link).toHaveAttribute('href', '/login');
    expect(link).toHaveClass('landing-btn-entrar');
    expect(link).toHaveClass('inline-flex');
    expect(link).toHaveClass('items-center');
    expect(link).toHaveClass('justify-center');
  });
});
