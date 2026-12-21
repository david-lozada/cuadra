import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { HealthController } from '../health.controller';
import { PrismaService } from '../../../shared/prisma/prisma.service';

describe('HealthController', () => {
  let app: INestApplication<App>;
  const prisma = {
    $queryRaw: jest.fn(),
  };

  beforeEach(async () => {
    prisma.$queryRaw.mockReset();
    const moduleFixture = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/health/live returns ok without touching the database', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/health/live')
      .expect(200);

    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.timestamp).toEqual(expect.any(String));
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('HEAD /api/health/live returns 200 without touching the database', async () => {
    await request(app.getHttpServer()).head('/api/health/live').expect(200);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('GET /api/health still reports database readiness', async () => {
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    const res = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);

    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database).toBe('connected');
    expect(prisma.$queryRaw).toHaveBeenCalled();
  });
});
