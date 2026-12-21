import { mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { Readable } from 'stream';
import { UploadsStorageService } from '../uploads-storage.service';

async function collectStream(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    if (Buffer.isBuffer(chunk)) {
      chunks.push(chunk);
    } else if (typeof chunk === 'string') {
      chunks.push(Buffer.from(chunk));
    } else {
      chunks.push(Buffer.from(chunk as Uint8Array));
    }
  }
  return Buffer.concat(chunks);
}

const JPEG: Buffer = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
]);

describe('UploadsStorageService', () => {
  const originalEnv = { ...process.env };
  let localDir: string;

  beforeEach(() => {
    localDir = mkdtempSync(join(tmpdir(), 'cuadra-uploads-'));
    process.env = { ...originalEnv };
    delete process.env.R2_ENDPOINT;
    delete process.env.R2_ACCESS_KEY_ID;
    delete process.env.R2_SECRET_ACCESS_KEY;
    delete process.env.R2_BUCKET;
    delete process.env.R2_PUBLIC_URL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    rmSync(localDir, { recursive: true, force: true });
  });

  it('falls back to local disk when R2 env vars are unset', async () => {
    const storage = new UploadsStorageService({ localDir });

    expect(storage.isR2Enabled()).toBe(false);

    const stored = await storage.save({
      buffer: JPEG,
      originalName: 'proof.jpg',
      mimeType: 'image/jpeg',
    });

    expect(stored.filename).toMatch(/\.jpg$/);
    expect(stored.path).toBe(`/api/uploads/${stored.filename}`);
    expect(readFileSync(join(localDir, stored.filename))).toEqual(JPEG);

    const opened = await storage.open(stored.filename);
    expect(opened).not.toBeNull();
    expect(opened?.contentType).toBe('image/jpeg');
    expect(await collectStream(opened!.stream)).toEqual(JPEG);
  });

  it('stores proofs in R2 and returns the public URL when R2 is configured', async () => {
    process.env.R2_ENDPOINT = 'https://example.r2.cloudflarestorage.com';
    process.env.R2_ACCESS_KEY_ID = 'r2-key';
    process.env.R2_SECRET_ACCESS_KEY = 'r2-secret';
    process.env.R2_BUCKET = 'cuadra-proofs';
    process.env.R2_PUBLIC_URL = 'https://proofs.example.com/';

    const objects = new Map<string, { body: Buffer; contentType: string }>();
    const send = jest.fn(
      async (command: { input: Record<string, unknown> }) => {
        const input = command.input;
        if (input.Body) {
          objects.set(String(input.Key), {
            body: Buffer.from(input.Body as Uint8Array),
            contentType: String(input.ContentType),
          });
          return {};
        }

        const stored = objects.get(String(input.Key));
        if (!stored) {
          const error = new Error('NoSuchKey') as Error & { name: string };
          error.name = 'NoSuchKey';
          throw error;
        }

        return {
          Body: Readable.from(stored.body),
          ContentType: stored.contentType,
          ContentLength: stored.body.length,
        };
      },
    );

    const storage = new UploadsStorageService({
      localDir,
      s3Client: { send },
    });

    expect(storage.isR2Enabled()).toBe(true);

    const stored = await storage.save({
      buffer: JPEG,
      originalName: 'receipt.jpg',
      mimeType: 'image/jpeg',
    });

    expect(stored.path).toBe(`https://proofs.example.com/${stored.filename}`);
    expect(send).toHaveBeenCalled();
    expect(objects.get(stored.filename)?.body).toEqual(JPEG);

    const opened = await storage.open(stored.filename);
    expect(opened?.contentType).toBe('image/jpeg');
    expect(await collectStream(opened!.stream)).toEqual(JPEG);
  });

  it('returns an authenticated API path in R2 mode when R2_PUBLIC_URL is unset', async () => {
    process.env.R2_ENDPOINT = 'https://example.r2.cloudflarestorage.com';
    process.env.R2_ACCESS_KEY_ID = 'r2-key';
    process.env.R2_SECRET_ACCESS_KEY = 'r2-secret';
    process.env.R2_BUCKET = 'cuadra-proofs';

    const send = jest.fn().mockResolvedValue({});
    const storage = new UploadsStorageService({
      localDir,
      s3Client: { send },
    });

    const stored = await storage.save({
      buffer: JPEG,
      originalName: 'receipt.jpg',
      mimeType: 'image/jpeg',
    });

    expect(stored.path).toBe(`/api/uploads/${stored.filename}`);
  });

  it('rejects path traversal when opening a stored proof', async () => {
    const storage = new UploadsStorageService({ localDir });
    await expect(storage.open('../secret.txt')).resolves.toBeNull();
    await expect(storage.open('foo/../../etc/passwd')).resolves.toBeNull();
  });
});
