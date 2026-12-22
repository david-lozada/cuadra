import { expectedCashFromSession } from '../cash-register.service';

describe('cash register expected cash', () => {
  it('C2: $10 cash at rate 50 adds 500 Bs, not 10', () => {
    const result = expectedCashFromSession({
      initialCash: 1000,
      initialCashUsd: 0,
      sales: [
        {
          status: 'ISSUED',
          exchangeRate: 50,
          payments: [{ method: 1, amount: 10, currency: 'USD' }],
        },
      ],
    });
    expect(result.expectedCash).toBe(1500);
    expect(result.expectedCashUsd).toBe(10);
  });

  it('M2: excludes ANNULLED and DRAFT and includes initialCashUsd', () => {
    const result = expectedCashFromSession({
      initialCash: 1000,
      initialCashUsd: 20,
      sales: [
        {
          status: 'DRAFT',
          exchangeRate: 50,
          payments: [{ method: 1, amount: 200, currency: 'VED' }],
        },
        {
          status: 'ANNULLED',
          exchangeRate: 50,
          payments: [{ method: 1, amount: 300, currency: 'VED' }],
        },
        {
          status: 'ISSUED',
          exchangeRate: 50,
          payments: [{ method: 1, amount: 5, currency: 'USD' }],
        },
      ],
    });
    expect(result.expectedCash).toBe(1250);
    expect(result.expectedCashUsd).toBe(25);
  });
});
