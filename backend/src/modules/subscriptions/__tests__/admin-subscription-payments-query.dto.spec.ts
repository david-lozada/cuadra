import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AdminSubscriptionPaymentsQueryDto } from '../dto/admin-subscription-payments-query.dto';

describe('AdminSubscriptionPaymentsQueryDto', () => {
  async function parse(query: Record<string, unknown>) {
    const dto = plainToInstance(AdminSubscriptionPaymentsQueryDto, query);
    const errors = await validate(dto);
    return { dto, errors };
  }

  it('normalizes uppercase status values', async () => {
    const { dto, errors } = await parse({ status: 'APPROVED' });
    expect(errors).toHaveLength(0);
    expect(dto.status).toBe('approved');
  });

  it('treats status=all as no status filter', async () => {
    const { dto, errors } = await parse({ status: 'all' });
    expect(errors).toHaveLength(0);
    expect(dto.status).toBeUndefined();
  });

  it('accepts plan slug and inclusive date bounds', async () => {
    const { dto, errors } = await parse({
      planSlug: 'profesional',
      dateFrom: '2026-12-01',
      dateTo: '2026-12-31',
    });
    expect(errors).toHaveLength(0);
    expect(dto.planSlug).toBe('profesional');
    expect(dto.dateFrom).toBe('2026-12-01');
    expect(dto.dateTo).toBe('2026-12-31');
  });

  it('rejects an unknown status', async () => {
    const { errors } = await parse({ status: 'cancelled' });
    expect(errors.length).toBeGreaterThan(0);
  });
});
