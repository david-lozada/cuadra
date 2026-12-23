import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LoginForm from '@/features/auth/components/login-form';

vi.mock('@/i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, tp: (k: string) => k }),
}));

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => new URLSearchParams(),
}));

const mockLogin = vi.fn();
vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({ login: mockLogin }),
}));

vi.mock('@/features/auth/services/auth.service', () => ({
  authService: { login: vi.fn() },
}));

vi.mock('sileo', () => ({
  sileo: { error: vi.fn(), warning: vi.fn(), success: vi.fn() },
}));

import { sileo } from 'sileo';

describe('LoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('applies the entrar hover animation class to the submit button', () => {
    render(<LoginForm />);

    const submitButton = screen.getByRole('button', { name: 'auth.loginButton' });
    expect(submitButton).toHaveClass('landing-btn-entrar');
    expect(submitButton).toHaveClass('neo-cta');
    expect(submitButton).toHaveClass('h-11');
    expect(submitButton).toHaveClass('w-full');
    expect(submitButton).toHaveClass('rounded-2xl');
    expect(submitButton).toBeEnabled();
  });

  it('disables the animated submit button while login is in progress', async () => {
    let resolveLogin: (value: { organizations: unknown[] }) => void = () => undefined;
    mockLogin.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve;
        }),
    );
    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText('auth.email'), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByLabelText('auth.password'), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'auth.loginButton' }));

    const loadingButton = await screen.findByRole('button', { name: 'auth.loggingIn' });
    expect(loadingButton).toBeDisabled();
    expect(loadingButton).toHaveClass('landing-btn-entrar');

    resolveLogin({ organizations: [] });
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalled();
    });
  });

  it('renders email and password inputs', () => {
    render(<LoginForm />);

    const emailInput = screen.getByLabelText('auth.email');
    const passwordInput = screen.getByLabelText('auth.password');

    expect(emailInput).toBeInTheDocument();
    expect(emailInput).toHaveAttribute('type', 'email');
    expect(emailInput).toHaveAttribute('required');

    expect(passwordInput).toBeInTheDocument();
    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(passwordInput).toHaveAttribute('required');
  });

  it('shows validation errors on empty submit', () => {
    render(<LoginForm />);

    const submitButton = screen.getByRole('button', { name: 'auth.loginButton' });
    fireEvent.click(submitButton);

    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('calls login API on valid submit', async () => {
    mockLogin.mockResolvedValueOnce({ organizations: [] });
    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText('auth.email'), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByLabelText('auth.password'), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'auth.loginButton' }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('test@example.com', 'password123');
    });
  });

  it('shows a toast on API failure instead of a raw error banner', async () => {
    mockLogin.mockRejectedValueOnce({
      response: {
        status: 401,
        data: { error: { code: 'HTTP_401', message: 'AUTH.INVALID_CREDENTIALS' } },
      },
    });
    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText('auth.email'), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByLabelText('auth.password'), {
      target: { value: 'wrong' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'auth.loginButton' }));

    await waitFor(() => {
      expect(sileo.error).toHaveBeenCalledWith({
        description: 'Usuario o contraseña incorrecta',
      });
    });
    expect(screen.queryByText('AUTH.INVALID_CREDENTIALS')).not.toBeInTheDocument();
    expect(screen.queryByText('auth.error')).not.toBeInTheDocument();
  });

  it('redirects on successful login', async () => {
    mockLogin.mockResolvedValueOnce({ organizations: [] });
    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText('auth.email'), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByLabelText('auth.password'), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'auth.loginButton' }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });
  });
});
