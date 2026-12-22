import { describe, expect, it } from 'vitest';
import { hasPlanLevel } from '@/lib/plan/plan-level';

describe('hasPlanLevel', () => {
  it('allows negocio and higher plans to meet the negocio tier', () => {
    expect(hasPlanLevel('negocio', 'negocio')).toBe(true);
    expect(hasPlanLevel('profesional', 'negocio')).toBe(true);
    expect(hasPlanLevel('empresarial', 'negocio')).toBe(true);
    expect(hasPlanLevel('starter', 'negocio')).toBe(true);
  });

  it('rejects basico and missing plans for negocio writes', () => {
    expect(hasPlanLevel('basico', 'negocio')).toBe(false);
    expect(hasPlanLevel('free', 'negocio')).toBe(false);
    expect(hasPlanLevel(null, 'negocio')).toBe(false);
    expect(hasPlanLevel(undefined, 'negocio')).toBe(false);
    expect(hasPlanLevel('unknown', 'negocio')).toBe(false);
  });

  it('lets basico and legacy free plans read basico-tier resources', () => {
    expect(hasPlanLevel('basico', 'basico')).toBe(true);
    expect(hasPlanLevel('free', 'basico')).toBe(true);
  });

  it('bypasses plan checks only for the platform master role', () => {
    expect(hasPlanLevel('basico', 'negocio', { systemRoleSlug: 'master' })).toBe(true);
    expect(hasPlanLevel(null, 'profesional', { systemRoleSlug: 'master' })).toBe(true);
    expect(hasPlanLevel('basico', 'negocio', { systemRoleSlug: 'admin' })).toBe(false);
    expect(hasPlanLevel('basico', 'negocio', { systemRoleSlug: 'manager' })).toBe(false);
  });
});
