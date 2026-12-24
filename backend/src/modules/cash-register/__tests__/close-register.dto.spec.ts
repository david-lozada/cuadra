import {
  ArgumentMetadata,
  BadRequestException,
  ValidationPipe,
} from '@nestjs/common';
import { CloseRegisterDto } from '../dto/close-register.dto';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const metadata: ArgumentMetadata = {
  type: 'body',
  metatype: CloseRegisterDto,
  data: '',
};

describe('CloseRegisterDto validation', () => {
  test('accepts countedCash and countedCashUsd at zero or above', async () => {
    const result = (await pipe.transform(
      { countedCash: 0, countedCashUsd: 0 },
      metadata,
    )) as CloseRegisterDto;

    expect(result.countedCash).toBe(0);
    expect(result.countedCashUsd).toBe(0);
  });

  test('accepts omitted countedCashUsd for backwards compatibility', async () => {
    const result = (await pipe.transform(
      { countedCash: 120.5 },
      metadata,
    )) as CloseRegisterDto;

    expect(result.countedCash).toBe(120.5);
    expect(result.countedCashUsd).toBeUndefined();
  });

  test('rejects negative countedCash or countedCashUsd', async () => {
    await expect(
      pipe.transform({ countedCash: -1, countedCashUsd: 0 }, metadata),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      pipe.transform({ countedCash: 10, countedCashUsd: -0.01 }, metadata),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
