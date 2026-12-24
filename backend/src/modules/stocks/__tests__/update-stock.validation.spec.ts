import {
  ArgumentMetadata,
  BadRequestException,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { StocksController } from '../stocks.controller';
import { StocksService } from '../stocks.service';
import { UpdateStockDto } from '../dto/update-stock.dto';

const STOCK_ID = '00000000-0000-4000-8000-000000000010';
const PRODUCT_ID = '00000000-0000-4000-8000-000000000005';
const SUPPLIER_ID = '00000000-0000-4000-8000-0000000000aa';
const BATCH_ID = '00000000-0000-4000-8000-0000000000bb';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const metadata: ArgumentMetadata = {
  type: 'body',
  metatype: UpdateStockDto,
  data: '',
};

const screenshotPayload = {
  idProduct: PRODUCT_ID,
  idSupplier: SUPPLIER_ID,
  existence: 50,
  available: true,
};

describe('UpdateStockDto validation', () => {
  test('acepta el payload de Editar Entrada con Disponible y Lote omitido', async () => {
    const result = (await pipe.transform(
      screenshotPayload,
      metadata,
    )) as UpdateStockDto;

    expect(result.available).toBe(true);
    expect(result.existence).toBe(50);
    expect(result.idSupplier).toBe(SUPPLIER_ID);
  });

  test('acepta idBatch null para Lote Ninguno', async () => {
    const result = (await pipe.transform(
      { ...screenshotPayload, idBatch: null },
      metadata,
    )) as UpdateStockDto;

    expect(result.idBatch).toBeNull();
  });

  test('acepta idBatch omitido', async () => {
    const result = (await pipe.transform(
      screenshotPayload,
      metadata,
    )) as UpdateStockDto;

    expect(result.idBatch).toBeUndefined();
  });

  test('acepta un UUID de lote', async () => {
    const result = (await pipe.transform(
      { ...screenshotPayload, idBatch: BATCH_ID },
      metadata,
    )) as UpdateStockDto;

    expect(result.idBatch).toBe(BATCH_ID);
  });

  test('normaliza idBatch e idSupplier vacíos a null', async () => {
    const result = (await pipe.transform(
      { ...screenshotPayload, idBatch: '', idSupplier: '' },
      metadata,
    )) as UpdateStockDto;

    expect(result.idBatch).toBeNull();
    expect(result.idSupplier).toBeNull();
  });

  test('acepta idSupplier null al limpiar el proveedor', async () => {
    const result = (await pipe.transform(
      { ...screenshotPayload, idSupplier: null },
      metadata,
    )) as UpdateStockDto;

    expect(result.idSupplier).toBeNull();
  });

  test('rechaza un lote que no es UUID', async () => {
    await expect(
      pipe.transform({ ...screenshotPayload, idBatch: 'lote-1' }, metadata),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('PATCH /api/stocks/:id validation', () => {
  let app: INestApplication<App>;
  const update = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [StocksController],
      providers: [{ provide: StocksService, useValue: { update } }],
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
    update.mockReset();
    update.mockResolvedValue({
      data: { id: STOCK_ID, existence: 50, available: true },
      message: 'STOCK.UPDATED',
    });
  });

  test('acepta Editar Entrada con Lote Ninguno y Disponible', async () => {
    await request(app.getHttpServer())
      .patch(`/api/stocks/${STOCK_ID}`)
      .send({ ...screenshotPayload, idBatch: null })
      .expect(200);

    expect(update).toHaveBeenCalledWith(
      STOCK_ID,
      expect.objectContaining({
        idProduct: PRODUCT_ID,
        idSupplier: SUPPLIER_ID,
        idBatch: null,
        existence: 50,
        available: true,
      }),
    );
  });

  test('acepta idBatch omitido', async () => {
    await request(app.getHttpServer())
      .patch(`/api/stocks/${STOCK_ID}`)
      .send(screenshotPayload)
      .expect(200);

    expect(update).toHaveBeenCalledWith(
      STOCK_ID,
      expect.objectContaining({
        existence: 50,
        available: true,
      }),
    );
    expect(update.mock.calls[0][1].idBatch).toBeUndefined();
  });
});
