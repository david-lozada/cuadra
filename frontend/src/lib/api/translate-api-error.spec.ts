import { describe, expect, it } from 'vitest';
import { isRawApiCode, translateApiError } from '@/lib/api/translate-api-error';

function apiError(message: string, code = 'HTTP_400') {
  return {
    response: {
      status: 400,
      data: { error: { code, message } },
    },
  };
}

describe('translateApiError', () => {
  it('detects raw server codes', () => {
    expect(isRawApiCode('AUTH.INVALID_CREDENTIALS')).toBe(true);
    expect(isRawApiCode('SALE_001')).toBe(true);
    expect(isRawApiCode('PLAN.UPGRADE_REQUIRED')).toBe(true);
    expect(isRawApiCode('Usuario o contraseña incorrecta')).toBe(false);
  });

  it('translates AUTH, USER, and SUPPORT_ACCESS codes into Spanish', () => {
    expect(translateApiError(apiError('AUTH.INVALID_CREDENTIALS'), 'fallback')).toBe(
      'Usuario o contraseña incorrecta',
    );
    expect(translateApiError(apiError('USER.ROLE_HIERARCHY'), 'fallback')).toBe(
      'No puedes asignar o gestionar este rol',
    );
    expect(translateApiError(apiError('SUPPORT_ACCESS.CONSENT_REQUIRED'), 'fallback')).toBe(
      'El cliente debe autorizar el acceso de soporte antes de impersonar.',
    );
  });

  it('translates SALE and PO app codes', () => {
    expect(translateApiError(apiError('SALE_001', 'SALE_001'), 'fallback')).toBe(
      'La venta no admite esta operación en su estado actual',
    );
    expect(translateApiError(apiError('PO_002', 'PO_002'), 'fallback')).toBe(
      'Pedido a proveedor no encontrado',
    );
  });

  it('keeps already-translated server messages', () => {
    expect(translateApiError(apiError('El código ya existe'), 'fallback')).toBe('El código ya existe');
  });

  it('never returns an unknown raw code', () => {
    const message = translateApiError(apiError('ORG.SOMETHING_NEW'), 'No se pudo completar la acción');
    expect(message).toBe('No se pudo completar la acción');
    expect(message).not.toContain('ORG.');
  });
});
