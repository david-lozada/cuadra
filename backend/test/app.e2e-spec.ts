import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { HealthController } from '../src/modules/health/health.controller';
import { PrismaService } from '../src/shared/prisma/prisma.service';

describe('Health (e2e)', () => {
  let app: INestApplication<App>;
  const prisma = {
    $queryRaw: jest.fn(),
  };

  beforeEach(async () => {
    prisma.$queryRaw.mockReset();
    const moduleFixture: TestingModule = await Test.createTestingModule({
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

  it('GET /api/health reports a connected database', async () => {
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    const res = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);

    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database).toBe('connected');
    expect(res.body.data.timestamp).toEqual(expect.any(String));
    expect(res.body.message).toBeNull();
  });

  it('GET /api/health returns 503 when the database is down', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));

    const res = await request(app.getHttpServer())
      .get('/api/health')
      .expect(503);

    expect(res.body.data.status).toBe('error');
    expect(res.body.data.database).toBe('disconnected');
    expect(res.body.message).toBe('HEALTH.DB_ERROR');
  });

  it('HEAD /api/health returns 200 when the database is up', async () => {
    prisma.$queryRaw.mockResolvedValue([1]);

    await request(app.getHttpServer()).head('/api/health').expect(200);
  });

  it('GET /api/health/live stays up without querying the database', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/health/live')
      .expect(200);

    expect(res.body.data.status).toBe('ok');
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
