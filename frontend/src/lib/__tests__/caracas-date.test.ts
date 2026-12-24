import { describe, expect, it } from 'vitest';
import {
  caracasCurrentMonthRange,
  caracasCurrentQuincenaRange,
  caracasFirstQuincenaRange,
  caracasSecondQuincenaRange,
} from '../caracas-date';

describe('Caracas fiscal date presets', () => {
  const december = new Date('2026-12-24T15:00:00.000Z');
  const earlyDecember = new Date('2026-12-10T15:00:00.000Z');

  it('builds first and second quincena ranges', () => {
    expect(caracasFirstQuincenaRange(december)).toEqual({ from: '2026-12-01', to: '2026-12-15' });
    expect(caracasSecondQuincenaRange(december)).toEqual({ from: '2026-12-16', to: '2026-12-31' });
  });

  it('defaults the current quincena from the Caracas calendar day', () => {
    expect(caracasCurrentQuincenaRange(earlyDecember)).toEqual({ from: '2026-12-01', to: '2026-12-15' });
    expect(caracasCurrentQuincenaRange(december)).toEqual({ from: '2026-12-16', to: '2026-12-31' });
  });

  it('covers the full current month', () => {
    expect(caracasCurrentMonthRange(december)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });
});
