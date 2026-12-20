import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { SyncController } from '../sync.controller';
import { SyncService } from '../sync.service';
import { PushRequestDto } from '../dto/push-mutation.dto';

const PRODUCT_ID = 'b9c6683f-622c-4906-9def-8087e3275e5e';

function posSaleBody(code = '00042') {
  return {
    mutations: [
      {
        operation: 'create',
        table: 'sales',
        data: {
          code,
          date: '2026-12-18T12:00:00.000Z',
          amount: 1800,
          amountUsd: 1.91,
          exchangeRate: 940.77,
          paymentMethod: 1,
          status: 1,
          items: [
            {
              productId: PRODUCT_ID,
              quantity: 1,
              unitPrice: 1800,
              unitPriceUsd: 1.91,
              subtotal: 1800,
              subtotalUsd: 1.91,
              taxName: 'Exento',
              taxPercentage: 0,
              taxAmount: 0,
              taxAmountUsd: 0,
            },
          ],
          totalTax: 0,
          totalTaxUsd: 0,
          payments: [{ method: 1, amount: 1800, currency: 'VED' }],
        },
        stockSnapshot: { [PRODUCT_ID]: 20 },
        localTimestamp: '2026-12-18T12:00:01.000Z',
      },
    ],
  };
}

describe('POST /api/sync/push validation', () => {
  let app: INestApplication<App>;
  const push = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [SyncController],
      providers: [{ provide: SyncService, useValue: { push } }],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    push.mockReset();
    push.mockResolvedValue({
      accepted: ['sale-1'],
      conflicts: [],
      errors: [],
    });
  });

  test('debe aceptar el payload de caja { mutations } y conservar la venta', async () => {
    const body = posSaleBody();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .send(body)
      .expect(201);

    expect(res.body).toEqual({
      accepted: ['sale-1'],
      conflicts: [],
      errors: [],
    });
    expect(push).toHaveBeenCalledTimes(1);

    const [mutations] = push.mock.calls[0] as [PushRequestDto['mutations']];
    expect(mutations).toHaveLength(1);
    expect(mutations[0].operation).toBe('create');
    expect(mutations[0].table).toBe('sales');
    expect(mutations[0].localTimestamp).toBe('2026-12-18T12:00:01.000Z');
    expect(mutations[0].stockSnapshot).toEqual({ [PRODUCT_ID]: 20 });
    expect(mutations[0].data).toMatchObject({
      code: '00042',
      status: 1,
      amount: 1800,
      exchangeRate: 940.77,
      paymentMethod: 1,
      payments: [{ method: 1, amount: 1800, currency: 'VED' }],
    });
    const items = (
      mutations[0].data as {
        items: Array<{ productId: string; quantity: number }>;
      }
    ).items;
    expect(items).toEqual([
      expect.objectContaining({
        productId: PRODUCT_ID,
        quantity: 1,
        unitPrice: 1800,
        subtotal: 1800,
      }),
    ]);
  });

  test('debe aceptar una mutación sin recordId (la caja no lo envía)', async () => {
    await request(app.getHttpServer())
      .post('/api/sync/push')
      .send(posSaleBody('00043'))
      .expect(201);

    const [mutations] = push.mock.calls[0] as [PushRequestDto['mutations']];
    expect(mutations[0].recordId).toBeUndefined();
  });

  test('debe rechazar un campo desconocido en la raíz', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .send({ ...posSaleBody(), extra: true })
      .expect(400);

    expect(JSON.stringify(res.body)).toContain('should not exist');
    expect(push).not.toHaveBeenCalled();
  });

  test('debe rechazar un campo desconocido dentro de la mutación', async () => {
    const body = posSaleBody();
    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .send({
        mutations: [{ ...body.mutations[0], clientOnly: 'nope' }],
      })
      .expect(400);

    expect(JSON.stringify(res.body)).toContain('should not exist');
    expect(push).not.toHaveBeenCalled();
  });

  test('debe rechazar operation inválida y un body sin mutations', async () => {
    const invalidOp = posSaleBody();
    invalidOp.mutations[0].operation = 'upsert' as 'create';

    await request(app.getHttpServer())
      .post('/api/sync/push')
      .send(invalidOp)
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/sync/push')
      .send({})
      .expect(400);

    expect(push).not.toHaveBeenCalled();
  });

  test('debe rechazar recordId que no es UUID', async () => {
    const body = posSaleBody();
    await request(app.getHttpServer())
      .post('/api/sync/push')
      .send({
        mutations: [{ ...body.mutations[0], recordId: 'rec-1' }],
      })
      .expect(400);

    expect(push).not.toHaveBeenCalled();
  });
});
