import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'fs';
import { extname, join } from 'path';
import { Readable } from 'stream';

export const UPLOADS_STORAGE_DEPS = 'UPLOADS_STORAGE_DEPS';

const SAFE_FILENAME = /^[A-Za-z0-9._-]+$/;
const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};
const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

export type StoredProof = {
  filename: string;
  originalName: string;
  path: string;
  size: number;
};

export type OpenedProof = {
  stream: Readable;
  contentType: string;
};

export type S3Like = {
  send: (command: unknown) => Promise<unknown>;
};

export type UploadsStorageDeps = {
  localDir?: string;
  env?: NodeJS.ProcessEnv;
  s3Client?: S3Like;
};

type R2Config = {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicUrl?: string;
};

@Injectable()
export class UploadsStorageService {
  private readonly deps: UploadsStorageDeps;
  private s3Client: S3Like | null = null;

  constructor(
    @Optional()
    @Inject(UPLOADS_STORAGE_DEPS)
    deps?: UploadsStorageDeps,
  ) {
    this.deps = deps ?? {};
  }

  isR2Enabled(): boolean {
    return this.readR2Config() !== null;
  }

  async save(input: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
  }): Promise<StoredProof> {
    const filename = this.buildFilename(input.originalName, input.mimeType);
    const r2 = this.readR2Config();

    if (r2) {
      await this.getS3Client(r2).send(
        new PutObjectCommand({
          Bucket: r2.bucket,
          Key: filename,
          Body: input.buffer,
          ContentType: input.mimeType,
        }),
      );
    } else {
      const dir = this.localDir();
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, filename), input.buffer);
    }

    return {
      filename,
      originalName: input.originalName,
      path: this.publicPath(filename, r2),
      size: input.buffer.length,
    };
  }

  async open(filename: string): Promise<OpenedProof | null> {
    if (!SAFE_FILENAME.test(filename)) {
      return null;
    }

    const r2 = this.readR2Config();
    if (r2) {
      try {
        const result = (await this.getS3Client(r2).send(
          new GetObjectCommand({
            Bucket: r2.bucket,
            Key: filename,
          }),
        )) as {
          Body?: unknown;
          ContentType?: string;
        };

        const stream = await this.toReadable(result.Body);
        if (!stream) return null;

        return {
          stream,
          contentType:
            result.ContentType ??
            this.contentTypeFor(filename) ??
            'application/octet-stream',
        };
      } catch {
        return null;
      }
    }

    const filePath = join(this.localDir(), filename);
    if (!existsSync(filePath)) {
      return null;
    }

    return {
      stream: createReadStream(filePath),
      contentType: this.contentTypeFor(filename) ?? 'application/octet-stream',
    };
  }

  private publicPath(filename: string, r2: R2Config | null): string {
    if (r2?.publicUrl) {
      return `${r2.publicUrl.replace(/\/+$/, '')}/${filename}`;
    }
    return `/api/uploads/${filename}`;
  }

  private readR2Config(): R2Config | null {
    const env = this.deps.env ?? process.env;
    const endpoint = env.R2_ENDPOINT?.trim();
    const accessKeyId = env.R2_ACCESS_KEY_ID?.trim();
    const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim();
    const bucket = env.R2_BUCKET?.trim();
    const publicUrl = env.R2_PUBLIC_URL?.trim();

    if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
      return null;
    }

    return {
      endpoint,
      accessKeyId,
      secretAccessKey,
      bucket,
      publicUrl: publicUrl || undefined,
    };
  }

  private getS3Client(config: R2Config): S3Like {
    if (this.deps.s3Client) {
      return this.deps.s3Client;
    }
    if (!this.s3Client) {
      this.s3Client = new S3Client({
        region: 'auto',
        endpoint: config.endpoint,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
      });
    }
    return this.s3Client;
  }

  private localDir(): string {
    return this.deps.localDir ?? join(process.cwd(), 'uploads');
  }

  private buildFilename(originalName: string, mimeType: string): string {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const fromName = extname(originalName).toLowerCase();
    const ext = MIME_BY_EXT[fromName]
      ? fromName
      : (EXT_BY_MIME[mimeType] ?? '');
    return `${unique}${ext}`;
  }

  private contentTypeFor(filename: string): string | undefined {
    return MIME_BY_EXT[extname(filename).toLowerCase()];
  }

  private async toReadable(body: unknown): Promise<Readable | null> {
    if (!body) return null;
    if (body instanceof Readable) return body;
    if (
      typeof body === 'object' &&
      typeof (body as { pipe?: unknown }).pipe === 'function'
    ) {
      return body as Readable;
    }
    if (
      typeof body === 'object' &&
      typeof (body as { transformToByteArray?: unknown })
        .transformToByteArray === 'function'
    ) {
      const bytes = await (
        body as { transformToByteArray: () => Promise<Uint8Array> }
      ).transformToByteArray();
      return Readable.from(Buffer.from(bytes));
    }
    if (
      typeof body === 'object' &&
      typeof (body as AsyncIterable<unknown>)[Symbol.asyncIterator] ===
        'function'
    ) {
      return Readable.from(body as AsyncIterable<unknown>);
    }
    return null;
  }
}
