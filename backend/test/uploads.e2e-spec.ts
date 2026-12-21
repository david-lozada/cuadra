import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { Readable } from 'stream';
import request from 'supertest';
import type { App } from 'supertest/types';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { UploadsController } from '../src/modules/uploads/uploads.controller';
import { UploadsStorageService } from '../src/modules/uploads/uploads-storage.service';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

class HeaderAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
    }>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException();
    }
    return true;
  }
}

describe('Uploads proof flow (e2e)', () => {
  let app: INestApplication<App>;
  let localDir: string;
  const originalEnv = { ...process.env };

  async function createApp(storage: UploadsStorageService) {
    const moduleFixture = await Test.createTestingModule({
      controllers: [UploadsController],
      providers: [
        { provide: UploadsStorageService, useValue: storage },
        { provide: APP_GUARD, useClass: HeaderAuthGuard },
      ],
    }).compile();

    const nestApp = moduleFixture.createNestApplication();
    nestApp.setGlobalPrefix('api');
    nestApp.useGlobalInterceptors(
      new TransformInterceptor({ translate: (key: string) => key } as never),
    );
    await nestApp.init();
    return nestApp;
  }

  beforeEach(() => {
    localDir = mkdtempSync(join(tmpdir(), 'cuadra-uploads-e2e-'));
    process.env = { ...originalEnv };
    delete process.env.R2_ENDPOINT;
    delete process.env.R2_ACCESS_KEY_ID;
    delete process.env.R2_SECRET_ACCESS_KEY;
    delete process.env.R2_BUCKET;
    delete process.env.R2_PUBLIC_URL;
  });

  afterEach(async () => {
    process.env = { ...originalEnv };
    if (app) await app.close();
    rmSync(localDir, { recursive: true, force: true });
  });

  it('rejects unauthenticated proof viewing', async () => {
    app = await createApp(new UploadsStorageService({ localDir }));

    await request(app.getHttpServer())
      .get('/api/uploads/missing.jpg')
      .expect(401);
  });

  it('uploads to local disk and serves the proof when Authorization is present', async () => {
    app = await createApp(new UploadsStorageService({ localDir }));

    const upload = await request(app.getHttpServer())
      .post('/api/uploads/proof')
      .set('Authorization', 'Bearer test-token')
      .attach('file', JPEG, {
        filename: 'proof.jpg',
        contentType: 'image/jpeg',
      })
      .expect(201);

    expect(upload.body.data.path).toMatch(/^\/api\/uploads\/.+\.jpg$/);

    const filename = upload.body.data.filename as string;
    const viewed = await request(app.getHttpServer())
      .get(`/api/uploads/${filename}`)
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(Buffer.from(viewed.body)).toEqual(JPEG);
    expect(viewed.headers['content-type']).toMatch(/image\/jpeg/);
  });

  it('uploads to mocked R2 and returns a public proof URL', async () => {
    process.env.R2_ENDPOINT = 'https://example.r2.cloudflarestorage.com';
    process.env.R2_ACCESS_KEY_ID = 'r2-key';
    process.env.R2_SECRET_ACCESS_KEY = 'r2-secret';
    process.env.R2_BUCKET = 'cuadra-proofs';
    process.env.R2_PUBLIC_URL = 'https://proofs.example.com';

    const objects = new Map<string, Buffer>();
    const send = jest.fn(
      async (command: { input: Record<string, unknown> }) => {
        if (command.input.Body) {
          objects.set(
            String(command.input.Key),
            Buffer.from(command.input.Body as Uint8Array),
          );
          return {};
        }
        const body = objects.get(String(command.input.Key));
        if (!body) {
          const error = new Error('missing') as Error & {
            $metadata?: { httpStatusCode: number };
          };
          error.$metadata = { httpStatusCode: 404 };
          throw error;
        }
        return { Body: Readable.from(body), ContentType: 'image/jpeg' };
      },
    );

    app = await createApp(
      new UploadsStorageService({ localDir, s3Client: { send } }),
    );

    const upload = await request(app.getHttpServer())
      .post('/api/uploads/proof')
      .set('Authorization', 'Bearer test-token')
      .attach('file', JPEG, {
        filename: 'proof.jpg',
        contentType: 'image/jpeg',
      })
      .expect(201);

    expect(upload.body.data.path).toMatch(
      /^https:\/\/proofs\.example\.com\/.+\.jpg$/,
    );
    expect(send).toHaveBeenCalled();

    const filename = upload.body.data.filename as string;
    const viewed = await request(app.getHttpServer())
      .get(`/api/uploads/${filename}`)
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(Buffer.from(viewed.body)).toEqual(JPEG);
  });
});
