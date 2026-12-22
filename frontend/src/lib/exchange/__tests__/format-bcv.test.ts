import { describe, expect, it } from 'vitest';
import { formatBcvDelta, formatBcvRate, previousBcvRate } from '../format-bcv';

describe('formatBcvRate', () => {
  it('formats the live BCV rate with Venezuelan grouping', () => {
    expect(formatBcvRate(112.45)).toBe('Bs. 112,45');
  });
});

describe('formatBcvDelta', () => {
  it('returns a signed percent change against the previous day', () => {
    expect(formatBcvDelta(112.45, 112.11)).toBe('+0,3%');
  });

  it('returns null when there is no previous rate', () => {
    expect(formatBcvDelta(112.45, null)).toBeNull();
  });
});

describe('previousBcvRate', () => {
  it('picks the most recent earlier day with a BCV value', () => {
    expect(
      previousBcvRate(
        [
          { date: '2026-12-21T00:00:00.000Z', rateBcvUsd: 112.45 },
          { date: '2026-12-20T00:00:00.000Z', rateBcvUsd: 112.11 },
          { date: '2026-12-19T00:00:00.000Z', rateBcvUsd: null },
        ],
        '2026-12-21T00:00:00.000Z',
      ),
    ).toBe(112.11);
  });
});
