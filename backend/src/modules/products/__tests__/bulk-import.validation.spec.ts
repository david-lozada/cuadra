import {
  ArgumentMetadata,
  BadRequestException,
  ValidationPipe,
} from '@nestjs/common';
import { BulkImportProductsDto } from '../dto/bulk-import-products.dto';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const metadata: ArgumentMetadata = {
  type: 'body',
  metatype: BulkImportProductsDto,
  data: '',
};

describe('BulkImportProductsDto validation', () => {
  test('acepta un lote válido con duplicateMode skip', async () => {
    const result = (await pipe.transform(
      {
        duplicateMode: 'skip',
        rows: [{ name: 'Cafe', dollarPrice: 2.5, code: 'CAF-1' }],
      },
      metadata,
    )) as BulkImportProductsDto;

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].name).toBe('Cafe');
    expect(result.duplicateMode).toBe('skip');
  });

  test('rechaza más de 500 filas', async () => {
    const rows = Array.from({ length: 501 }, (_, i) => ({
      name: `P${i}`,
      dollarPrice: 1,
    }));
    await expect(pipe.transform({ rows }, metadata)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  test('rechaza duplicateMode desconocido', async () => {
    await expect(
      pipe.transform(
        {
          duplicateMode: 'merge',
          rows: [{ name: 'Cafe', dollarPrice: 1 }],
        },
        metadata,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
