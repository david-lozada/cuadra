import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ArApStatus, resolveArApStatus } from '../types/payment-method';
import { demoAccountsPayableData } from './demo-accounts-payable';

describe('seeded accounts payable', () => {
  it('keeps an open Bs. 75,000 balance marked open', () => {
    const row = demoAccountsPayableData('po-id', 'org-id');
    expect(row.amount - row.credit).toBe(75000);
    expect(row.status).toBe(ArApStatus.Open);
    expect(row.status).toBe(resolveArApStatus(row.amount, row.credit));
    expect(resolveArApStatus(row.amount, row.amount)).toBe(ArApStatus.Paid);
  });

  it('is the row prisma/seed.ts inserts', () => {
    const source = readFileSync(
      join(__dirname, '../../../prisma/seed.ts'),
      'utf8',
    );
    expect(source).toContain('demoAccountsPayableData(');
    expect(source).not.toMatch(/accountsPayable\.create\([\s\S]*status:\s*1/);
  });
});
