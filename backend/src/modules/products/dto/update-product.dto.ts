import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto';

export class UpdateProductDto extends PartialType(
  OmitType(CreateProductDto, [
    'initialStock',
    'initialSupplierId',
    'initialBatchId',
  ] as const),
) {}
