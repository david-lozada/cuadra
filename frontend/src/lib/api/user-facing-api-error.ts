import { sileo } from 'sileo';
import { isPlanRestrictionError } from '@/lib/api/plan-restriction';
import { translateApiError } from '@/lib/api/translate-api-error';

/** Shows a localized toast for an API failure: PLAN.* warning, otherwise error. */
export function notifyApiError(err: unknown, fallback: string): string {
  const message = translateApiError(err, fallback);
  if (isPlanRestrictionError(err)) {
    sileo.warning({ description: message });
  } else {
    sileo.error({ description: message });
  }
  return message;
}

/**
 * Maps API failures for UI handlers.
 * Always toasts, and returns '' so callers do not leave a red alert banner.
 */
export function userFacingApiError(err: unknown, fallback: string): string {
  notifyApiError(err, fallback);
  return '';
}

/** Same mapping as {@link userFacingApiError}, for call sites that already toast. */
export function toastUserFacingApiError(err: unknown, fallback: string): void {
  notifyApiError(err, fallback);
}
