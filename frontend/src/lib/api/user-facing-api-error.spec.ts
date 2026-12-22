import { describe, expect, it, vi, beforeEach } from 'vitest';
import { toastUserFacingApiError, userFacingApiError } from '@/lib/api/user-facing-api-error';

vi.mock('sileo', () => ({
  sileo: { warning: vi.fn(), error: vi.fn() },
}));

import { sileo } from 'sileo';

describe('userFacingApiError', () => {
  beforeEach(() => {
    vi.mocked(sileo.warning).mockClear();
    vi.mocked(sileo.error).mockClear();
  });

  it('routes PLAN.* failures to a warning toast and returns an empty banner message', () => {
    const err = {
      response: {
        status: 403,
        data: { error: { code: 'HTTP_403', message: 'PLAN.UPGRADE_REQUIRED' } },
      },
    };

    expect(userFacingApiError(err, 'Error al guardar')).toBe('');
    expect(sileo.warning).toHaveBeenCalledWith({
      description: 'Esta acción requiere un plan superior. Actualiza tu plan para continuar.',
    });
    expect(sileo.error).not.toHaveBeenCalled();
  });

  it('routes other API errors to an error toast with translated copy', () => {
    const err = {
      response: {
        status: 401,
        data: { error: { code: 'HTTP_401', message: 'AUTH.INVALID_CREDENTIALS' } },
      },
    };

    expect(userFacingApiError(err, 'Error al guardar')).toBe('');
    expect(sileo.error).toHaveBeenCalledWith({
      description: 'Usuario o contraseña incorrecta',
    });
    expect(sileo.warning).not.toHaveBeenCalled();
  });

  it('toasts a generic fallback instead of an unknown raw code', () => {
    const err = {
      response: {
        status: 400,
        data: { error: { code: 'HTTP_400', message: 'ORG.UNKNOWN_CODE' } },
      },
    };

    toastUserFacingApiError(err, 'No se pudo completar la acción');
    expect(sileo.error).toHaveBeenCalledWith({
      description: 'No se pudo completar la acción',
    });
  });
});
