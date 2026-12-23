import { translate, translateWithParams } from '@/i18n/i18n.service';
import { extractApiError, extractApiErrorCode } from '@/lib/api/extract-api-error';

const PLAN_MESSAGE_KEYS: Record<string, string> = {
  'PLAN.UPGRADE_REQUIRED': 'plan.upgradeRequired',
  'PLAN.NO_PLAN': 'plan.noPlan',
  'PLAN.LIMIT_REACHED': 'plan.limitReached',
  'PLAN.MAX_CASH_REGISTERS_REACHED': 'plan.maxCashRegistersReached',
};

function readErrorDetails(err: unknown): unknown {
  if (!err || typeof err !== 'object') return undefined;
  return (err as { response?: { data?: { error?: { details?: unknown } } } })?.response?.data?.error
    ?.details;
}

function planRestrictionCode(err: unknown): string | null {
  const message = extractApiError(err);
  const code = extractApiErrorCode(err);
  if (message?.startsWith('PLAN.')) return message;
  if (code?.startsWith('PLAN.')) return code;
  return null;
}

function detailValue(details: unknown, keys: string[]): string | undefined {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return undefined;
  const record = details as Record<string, unknown>;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value;
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return undefined;
}

export function isPlanRestrictionError(err: unknown): boolean {
  return planRestrictionCode(err) !== null;
}

export function getPlanRestrictionMessage(err: unknown): string | null {
  const code = planRestrictionCode(err);
  if (!code) return null;

  const details = readErrorDetails(err);
  if (code === 'PLAN.UPGRADE_REQUIRED') {
    const plan = detailValue(details, ['requiredPlan', 'plan', 'planName']);
    if (plan) return translateWithParams('plan.upgradeRequiredNamed', { plan });
  }
  if (code === 'PLAN.LIMIT_REACHED') {
    const limit = detailValue(details, ['limit', 'max', 'maxProducts']);
    if (limit) return translateWithParams('plan.limitReachedNamed', { limit });
  }

  const key = PLAN_MESSAGE_KEYS[code] ?? 'plan.generic';
  const translated = translate(key);
  return translated.startsWith('PLAN.') ? translate('plan.generic') : translated;
}
