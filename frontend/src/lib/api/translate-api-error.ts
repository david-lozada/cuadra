import { translate } from '@/i18n/i18n.service';
import { extractApiError, extractApiErrorCode } from '@/lib/api/extract-api-error';
import { getPlanRestrictionMessage, isPlanRestrictionError } from '@/lib/api/plan-restriction';

const RAW_CODE =
  /^(?:[A-Z][A-Z0-9_]+(?:\.[A-Z0-9_]+)+|[A-Z]+_\d{3}|[A-Z]+_DYN_\d{3}|HTTP_\d{3}|INTERNAL_ERROR|ADMIN_APPROVAL_[A-Z0-9_]+)$/;

const I18N_KEY_LIKE = /^[a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9_]+)+$/;

export function isRawApiCode(value: string | null | undefined): boolean {
  return Boolean(value && RAW_CODE.test(value));
}

function lookup(code: string): string | null {
  const translated = translate(`apiError.${code}`);
  if (translated !== `apiError.${code}`) return translated;
  return null;
}

function mappedOrFriendly(value: string | null | undefined): string | null {
  if (!value) return null;
  if (isRawApiCode(value) || I18N_KEY_LIKE.test(value)) {
    return lookup(value);
  }
  return value;
}

/** Turns a server error into localized copy and never returns a raw code. */
export function translateApiError(err: unknown, fallback: string): string {
  if (isPlanRestrictionError(err)) {
    return getPlanRestrictionMessage(err) ?? translate('plan.generic');
  }

  const message = extractApiError(err);
  const code = extractApiErrorCode(err);

  if (code && !code.startsWith('HTTP_')) {
    const fromCode = lookup(code);
    if (fromCode) return fromCode;
  }

  const fromMessage = mappedOrFriendly(message);
  if (fromMessage) return fromMessage;

  if (fallback && !isRawApiCode(fallback)) return fallback;
  return translate('apiError.generic');
}
