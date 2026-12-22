import {
  ArgumentMetadata,
  BadRequestException,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { SalesListQueryDto } from '../../sales/dto/sales-list-query.dto';
import { ProductsController } from '../products.controller';
import { ProductsService } from '../products.service';
import { ProductsQueryDto } from '../dto/products-query.dto';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

function queryOf(metatype: ArgumentMetadata['metatype']): ArgumentMetadata {
  return { type: 'query', metatype, data: '' };
}

async function expectQueryRejected(
  metatype: ArgumentMetadata['metatype'],
  payload: Record<string, string>,
  fragment: string,
) {
  try {
    await pipe.transform(payload, queryOf(metatype));
    throw new Error('expected validation to reject');
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    expect(
      JSON.stringify((error as BadRequestException).getResponse()),
    ).toContain(fragment);
  }
}

describe('GET /api/products includeStock validation', () => {
  let app: INestApplication<App>;
  const findAll = jest.fn();
  const findAllWithStock = jest.fn();

  const stockPage = {
    data: [
      {
        id: '00000000-0000-0000-0000-000000000001',
        code: 'PROD-001',
        name: 'Laptop',
        price: 45000,
        stock: 15,
      },
    ],
    total: 1,
    page: 1,
    limit: 20,
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProductsController],
      providers: [
        {
          provide: ProductsService,
          useValue: { findAll, findAllWithStock },
        },
      ],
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
    findAll.mockReset();
    findAllWithStock.mockReset();
    findAll.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20 });
    findAllWithStock.mockResolvedValue(stockPage);
  });

  test('debe aceptar includeStock=true, transformarlo a boolean y devolver stock', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/products')
      .query({ includeStock: 'true', page: '2', limit: '5' })
      .expect(200);

    expect(res.body.data[0].stock).toBe(15);
    expect(findAllWithStock).toHaveBeenCalledTimes(1);
    expect(findAllWithStock).toHaveBeenCalledWith(2, 5, false);
    expect(findAll).not.toHaveBeenCalled();
  });

  test('debe aceptar includeStock=false y listar sin stock', async () => {
    await request(app.getHttpServer())
      .get('/api/products')
      .query({ includeStock: 'false', search: 'Laptop' })
      .expect(200);

    expect(findAll).toHaveBeenCalledWith(1, 20, 'Laptop', false);
    expect(findAllWithStock).not.toHaveBeenCalled();
  });

  test('debe listar sin stock cuando includeStock se omite', async () => {
    await request(app.getHttpServer()).get('/api/products').expect(200);

    expect(findAll).toHaveBeenCalledWith(1, 20, undefined, false);
    expect(findAllWithStock).not.toHaveBeenCalled();
  });

  test('debe aceptar includeUnavailable=true y pasarlo al listado con stock', async () => {
    await request(app.getHttpServer())
      .get('/api/products')
      .query({ includeStock: 'true', includeUnavailable: 'true' })
      .expect(200);

    expect(findAllWithStock).toHaveBeenCalledWith(1, 20, true);
    expect(findAll).not.toHaveBeenCalled();
  });

  test('debe rechazar includeStock inválido', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/products')
      .query({ includeStock: 'maybe' })
      .expect(400);

    expect(JSON.stringify(res.body)).toContain('boolean');
    expect(findAll).not.toHaveBeenCalled();
    expect(findAllWithStock).not.toHaveBeenCalled();
  });

  test('debe rechazar un query param desconocido en GET /products', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/products')
      .query({ includeStock: 'true', leaked: '1' })
      .expect(400);

    expect(JSON.stringify(res.body)).toContain('should not exist');
    expect(findAll).not.toHaveBeenCalled();
    expect(findAllWithStock).not.toHaveBeenCalled();
  });

  test('transforma includeStock de string a boolean y conserva la paginación', async () => {
    const enabled = await pipe.transform(
      { includeStock: 'true', page: '2', limit: '5', search: 'Laptop' },
      queryOf(ProductsQueryDto),
    );
    expect(enabled).toBeInstanceOf(ProductsQueryDto);
    expect(enabled.includeStock).toBe(true);
    expect(enabled.page).toBe(2);
    expect(enabled.limit).toBe(5);
    expect(enabled.search).toBe('Laptop');

    const disabled = await pipe.transform(
      { includeStock: 'false' },
      queryOf(ProductsQueryDto),
    );
    expect(disabled.includeStock).toBe(false);

    const omitted = await pipe.transform({}, queryOf(ProductsQueryDto));
    expect(omitted.includeStock).toBeUndefined();
  });

  test('PaginationQueryDto sigue rechazando includeStock', async () => {
    await expectQueryRejected(
      PaginationQueryDto,
      { includeStock: 'true', page: '1' },
      'includeStock',
    );
  });

  test('SalesListQueryDto sigue rechazando includeStock', async () => {
    await expectQueryRejected(
      SalesListQueryDto,
      { includeStock: 'false' },
      'should not exist',
    );
  });
});
