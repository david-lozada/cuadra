import {
  Controller,
  Get,
  Post,
  Param,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import {
  MinOrgLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { UploadsStorageService } from './uploads-storage.service';

const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

const MAGIC_BYTES: Record<string, number[][]> = {
  'image/jpeg': [[0xff, 0xd8, 0xff]],
  'image/png': [[0x89, 0x50, 0x4e, 0x47]],
  'image/webp': [[0x52, 0x49, 0x46, 0x46]],
  'application/pdf': [[0x25, 0x50, 0x44, 0x46]],
};

function validateMagicBytes(buffer: Buffer, mimeType: string): boolean {
  const signatures = MAGIC_BYTES[mimeType];
  if (!signatures) return true;

  return signatures.some((sig) =>
    buffer.subarray(0, sig.length).equals(Buffer.from(sig)),
  );
}

@Controller('uploads')
@MinOrgLevel(ROLE_LEVEL.employee)
export class UploadsController {
  constructor(private readonly storage: UploadsStorageService) {}

  @Post('proof')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_SIZE },
      fileFilter: (_req, file, cb) => {
        if (ALLOWED_TYPES.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(
            new BadRequestException(
              'Invalid file type. Allowed: JPEG, PNG, WebP, PDF',
            ),
            false,
          );
        }
      },
    }),
  )
  async uploadProof(@UploadedFile() file: Express.Multer.File) {
    if (!file?.buffer) {
      throw new BadRequestException('File is required');
    }

    if (!validateMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestException(
        'File content does not match its declared type',
      );
    }

    const stored = await this.storage.save({
      buffer: file.buffer,
      originalName: file.originalname,
      mimeType: file.mimetype,
    });

    return {
      data: stored,
      message: 'UPLOAD.SUCCESS',
    };
  }

  @Get(':filename')
  async serveFile(@Param('filename') filename: string) {
    const opened = await this.storage.open(filename);
    if (!opened) {
      throw new NotFoundException('File not found');
    }

    return new StreamableFile(opened.stream, {
      type: opened.contentType,
      disposition: `inline; filename="${filename}"`,
    });
  }
}
