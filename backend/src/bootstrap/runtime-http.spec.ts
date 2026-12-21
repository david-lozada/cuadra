import { Body, Controller, INestApplication, Post, Req } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import request from 'supertest';
import type { App } from 'supertest/types';
import { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from './configure-app';

@Controller()
class ProbeController {
  @Post('echo')
  echo(@Body() body: { blob?: string }) {
    return { size: body.blob?.length ?? 0 };
  }

  @Post('ip')
  ip(@Req() req: Request) {
    return { ip: req.ip, ips: req.ips };
  }
}

describe('HTTP runtime hardening', () => {
  let app: INestApplication<App>;
  const previousFrontend = process.env.FRONTEND_URL;
  const previousTrust = process.env.TRUST_PROXY;
  const previousNodeEnv = process.env.NODE_ENV;

  beforeAll(async () => {
    process.env.FRONTEND_URL = 'https://cuadra.pages.dev,https://cuadra.app';
    process.env.TRUST_PROXY = '1';
    process.env.NODE_ENV = 'production';

    const moduleRef = await Test.createTestingModule({
      controllers: [ProbeController],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>({
      rawBody: true,
    });
    configureApp(app as NestExpressApplication);
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    restoreEnv('FRONTEND_URL', previousFrontend);
    restoreEnv('TRUST_PROXY', previousTrust);
    restoreEnv('NODE_ENV', previousNodeEnv);
  });

  it('accepts JSON bodies larger than the Express 100kb default', async () => {
    const blob = 'x'.repeat(200 * 1024);
    const res = await request(app.getHttpServer())
      .post('/api/echo')
      .send({ blob })
      .expect(201);

    expect(res.body.size).toBe(blob.length);
  });

  it('rejects JSON bodies above the 5mb bound', async () => {
    const blob = 'x'.repeat(5 * 1024 * 1024 + 1024);
    await request(app.getHttpServer())
      .post('/api/echo')
      .send({ blob })
      .expect(413);
  });

  it('allows credentialed CORS from the Cloudflare Pages origin', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/echo')
      .set('Origin', 'https://cuadra.pages.dev')
      .send({ blob: 'ok' })
      .expect(201);

    expect(res.headers['access-control-allow-origin']).toBe(
      'https://cuadra.pages.dev',
    );
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('sets Cross-Origin-Resource-Policy to cross-origin for split frontend/API domains', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/echo')
      .set('Origin', 'https://cuadra.pages.dev')
      .send({ blob: 'ok' })
      .expect(201);

    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
  });

  it('uses the forwarded client IP when trust proxy is enabled', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/ip')
      .set('X-Forwarded-For', '203.0.113.50')
      .send({})
      .expect(201);

    expect(res.body.ip).toBe('203.0.113.50');
  });
});

function restoreEnv(key: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = value;
  }
}
