import { describe, expect, it } from 'vitest';
import { companyInitials, isBusinessTaxId, isMobilePhone, personInitials } from '../lib/identity';
import { aggregatePartyBalances, sumBalances } from '../lib/balances';

describe('directory identity helpers', () => {
  it('treats J/G/C tax ids as businesses', () => {
    expect(isBusinessTaxId('J-41203948-2')).toBe(true);
    expect(isBusinessTaxId('V-24819032')).toBe(false);
    expect(isBusinessTaxId('E-84123456')).toBe(false);
  });

  it('builds initials from names', () => {
    expect(personInitials('María Fernanda', 'Rodríguez')).toBe('MR');
    expect(companyInitials('Distribuidora La Vega')).toBe('DL');
  });

  it('detects Venezuelan mobile numbers', () => {
    expect(isMobilePhone('0414-555-9034')).toBe(true);
    expect(isMobilePhone('0212-555-0148')).toBe(false);
  });
});

describe('directory balance aggregation', () => {
  it('sums open positive balances per party and ignores paid rows', () => {
    const map = aggregatePartyBalances([
      { partyId: 'c1', balance: 100, status: 0 },
      { partyId: 'c1', balance: 50, status: 0 },
      { partyId: 'c2', balance: 20, status: 1 },
      { partyId: null, balance: 9, status: 0 },
    ]);
    expect(map.get('c1')).toEqual({ count: 2, balance: 150 });
    expect(map.has('c2')).toBe(false);
    expect(sumBalances(map)).toBe(150);
  });
});
