import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateSaleDto } from '../dto/create-sale.dto';

describe('CreateSaleDto withholdingPercentage', () => {
  const basePayload = {
    date: '2026-01-01',
    amount: 100,
    amountUsd: 2,
    exchangeRate: 50,
    status: 1,
    items: [
      {
        productId: '00000000-0000-0000-0000-000000000099',
        quantity: 2,
        unitPrice: 50,
        unitPriceUsd: 1,
        subtotal: 100,
        subtotalUsd: 2,
      },
    ],
  };

  async function parse(overrides: Record<string, unknown> = {}) {
    const dto = plainToInstance(CreateSaleDto, {
      ...basePayload,
      ...overrides,
    });
    const errors = await validate(dto);
    return { dto, errors };
  }

  function withholdingErrors(errors: Awaited<ReturnType<typeof validate>>) {
    return errors.filter((error) => error.property === 'withholdingPercentage');
  }

  it.each([undefined, null, 0])(
    'accepts non-withholding withholdingPercentage %p',
    async (withholdingPercentage) => {
      const payload =
        withholdingPercentage === undefined ? {} : { withholdingPercentage };
      const { errors } = await parse(payload);
      expect(withholdingErrors(errors)).toHaveLength(0);
    },
  );

  it.each([75, 100])(
    'accepts Venezuelan IVA withholdingPercentage %p',
    async (withholdingPercentage) => {
      const { errors } = await parse({ withholdingPercentage });
      expect(withholdingErrors(errors)).toHaveLength(0);
    },
  );

  it.each([50, 80, 1, 99])(
    'rejects invalid withholdingPercentage %p',
    async (withholdingPercentage) => {
      const { errors } = await parse({ withholdingPercentage });
      expect(withholdingErrors(errors).length).toBeGreaterThan(0);
    },
  );
});
