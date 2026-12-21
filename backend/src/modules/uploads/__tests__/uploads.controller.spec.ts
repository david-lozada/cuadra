import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UploadsController } from '../uploads.controller';
import { UploadsStorageService } from '../uploads-storage.service';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

describe('UploadsController', () => {
  const storage = {
    save: jest.fn(),
    open: jest.fn(),
  };

  let controller: UploadsController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [UploadsController],
      providers: [{ provide: UploadsStorageService, useValue: storage }],
    }).compile();
    controller = moduleRef.get(UploadsController);
  });

  it('rejects uploads whose bytes do not match the declared type', async () => {
    await expect(
      controller.uploadProof({
        buffer: Buffer.from('not-a-jpeg'),
        originalname: 'proof.jpg',
        mimetype: 'image/jpeg',
        size: 10,
      } as Express.Multer.File),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('stores a valid proof and returns the storage path', async () => {
    storage.save.mockResolvedValue({
      filename: '123.jpg',
      originalName: 'proof.jpg',
      path: '/api/uploads/123.jpg',
      size: JPEG.length,
    });

    const result = await controller.uploadProof({
      buffer: JPEG,
      originalname: 'proof.jpg',
      mimetype: 'image/jpeg',
      size: JPEG.length,
    } as Express.Multer.File);

    expect(storage.save).toHaveBeenCalledWith({
      buffer: JPEG,
      originalName: 'proof.jpg',
      mimeType: 'image/jpeg',
    });
    expect(result.data.path).toBe('/api/uploads/123.jpg');
  });
});
