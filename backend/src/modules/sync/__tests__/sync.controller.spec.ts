import { HttpStatus, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Server } from 'http';
import request from 'supertest';
import { SyncController } from '../sync.controller';
import { SyncService } from '../sync.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { SalesService } from '../../sales/sales.service';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const CONFLICT_ID = '22222222-2222-4222-8222-222222222222';

describe('Sync endpoints without organization context', () => {
  let app: INestApplication;
  let currentOrgId: string | undefined;

  const prisma = {
    product: { findMany: jest.fn() },
    customer: { findMany: jest.fn() },
    exchangeRate: { findMany: jest.fn() },
    exchangeRateDay: { findMany: jest.fn() },
    supplier: { findMany: jest.fn() },
    company: { findMany: jest.fn() },
    tax: { findMany: jest.fn() },
    brand: { findMany: jest.fn() },
    category: { findMany: jest.fn() },
    cashRegister: { findMany: jest.fn() },
    syncCursor: { upsert: jest.fn() },
    syncConflict: {
      findMany: jest.fn(),
      createMany: jest.fn(),
      update: jest.fn(),
    },
    stock: { findMany: jest.fn() },
    sale: { findMany: jest.fn() },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [SyncController],
      providers: [
        SyncService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: ContextService,
          useValue: {
            getCurrent: () =>
              currentOrgId ? { organizationId: currentOrgId } : undefined,
          },
        },
        { provide: SalesService, useValue: { create: jest.fn() } },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  function http() {
    return request(app.getHttpServer() as Server);
  }

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    currentOrgId = undefined;
    jest.clearAllMocks();
    for (const model of [
      prisma.product,
      prisma.customer,
      prisma.exchangeRate,
      prisma.exchangeRateDay,
      prisma.supplier,
      prisma.company,
      prisma.tax,
      prisma.brand,
      prisma.category,
      prisma.cashRegister,
      prisma.stock,
      prisma.sale,
    ]) {
      model.findMany.mockResolvedValue([]);
    }
    prisma.syncCursor.upsert.mockResolvedValue({});
    prisma.syncConflict.findMany.mockResolvedValue([]);
    prisma.syncConflict.update.mockResolvedValue({
      id: CONFLICT_ID,
      status: 'resolved_server',
    });
  });

  test('GET /sync/pull returns 400 SYNC_001 instead of 500 when orgId is missing', async () => {
    const response = await http().get('/sync/pull');

    expect(response.status).toBe(HttpStatus.BAD_REQUEST);
    expect(response.status).not.toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(response.body.code).toBe('SYNC_001');
    expect(prisma.product.findMany).not.toHaveBeenCalled();
  });

  test('POST /sync/push returns 400 SYNC_001 when orgId is missing', async () => {
    const response = await http().post('/sync/push').send({ mutations: [] });

    expect(response.status).toBe(HttpStatus.BAD_REQUEST);
    expect(response.body.code).toBe('SYNC_001');
    expect(prisma.syncCursor.upsert).not.toHaveBeenCalled();
  });

  test('GET /sync/conflicts returns 400 SYNC_001 when orgId is missing', async () => {
    const response = await http().get('/sync/conflicts');

    expect(response.status).toBe(HttpStatus.BAD_REQUEST);
    expect(response.body.code).toBe('SYNC_001');
    expect(prisma.syncConflict.findMany).not.toHaveBeenCalled();
  });

  test('PATCH /sync/conflicts/:id/resolve returns 400 SYNC_001 when orgId is missing', async () => {
    const response = await http()
      .patch(`/sync/conflicts/${CONFLICT_ID}/resolve`)
      .send({ status: 'resolved_server' });

    expect(response.status).toBe(HttpStatus.BAD_REQUEST);
    expect(response.body.code).toBe('SYNC_001');
    expect(prisma.syncConflict.update).not.toHaveBeenCalled();
  });

  test('GET /sync/pull still returns the org delta when organization context exists', async () => {
    currentOrgId = ORG_ID;

    const response = await http().get('/sync/pull');

    expect(response.status).toBe(HttpStatus.OK);
    expect(response.body.products).toEqual([]);
    expect(response.body.hasMore).toBe(false);
    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: ORG_ID }),
      }),
    );
  });

  test('POST /sync/push still accepts an empty batch when organization context exists', async () => {
    currentOrgId = ORG_ID;

    const response = await http().post('/sync/push').send({ mutations: [] });

    expect(response.status).toBe(HttpStatus.CREATED);
    expect(response.body).toEqual({
      accepted: [],
      conflicts: [],
      errors: [],
      results: [],
    });
    expect(prisma.syncCursor.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: ORG_ID },
      }),
    );
  });
});
