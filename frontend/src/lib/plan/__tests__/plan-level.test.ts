import { describe, expect, it } from 'vitest';
import { hasPlanLevel } from '@/lib/plan/plan-level';

describe('hasPlanLevel', () => {
  it('allows starter and higher plans to meet the starter tier', () => {
    expect(hasPlanLevel('starter', 'starter')).toBe(true);
    expect(hasPlanLevel('professional', 'starter')).toBe(true);
    expect(hasPlanLevel('enterprise', 'starter')).toBe(true);
  });

  it('rejects free and missing plans for starter writes', () => {
    expect(hasPlanLevel('free', 'starter')).toBe(false);
    expect(hasPlanLevel(null, 'starter')).toBe(false);
    expect(hasPlanLevel(undefined, 'starter')).toBe(false);
    expect(hasPlanLevel('unknown', 'starter')).toBe(false);
  });

  it('lets free plans read free-tier resources', () => {
    expect(hasPlanLevel('free', 'free')).toBe(true);
  });

  it('bypasses plan checks only for the platform master role', () => {
    expect(hasPlanLevel('free', 'starter', { systemRoleSlug: 'master' })).toBe(true);
    expect(hasPlanLevel(null, 'professional', { systemRoleSlug: 'master' })).toBe(true);
    expect(hasPlanLevel('free', 'starter', { systemRoleSlug: 'admin' })).toBe(false);
    expect(hasPlanLevel('free', 'starter', { systemRoleSlug: 'manager' })).toBe(false);
  });
});
