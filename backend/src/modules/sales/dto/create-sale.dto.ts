import {
  IsString,
  IsOptional,
  IsInt,
  IsNumber,
  IsUUID,
  IsDateString,
  ValidateNested,
  IsArray,
  Min,
  Max,
  IsIn,
  ValidateIf,
  IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentMethod } from '../../../common/types/payment-method';

export class CreateSaleItemDto {
  @IsUUID()
  productId: string;

  @IsInt()
  quantity: number;

  @IsNumber()
  unitPrice: number;

  @IsNumber()
  unitPriceUsd: number;

  @IsNumber()
  subtotal: number;

  @IsNumber()
  subtotalUsd: number;

  @IsOptional()
  @IsString()
  taxName?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  taxPercentage?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  taxAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  taxAmountUsd?: number;

  @IsOptional()
  @IsString()
  observation?: string;
}

export class CasheaPaymentMetaDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(6)
  casheaLevel?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  downPaymentPercent?: number;

  @IsOptional()
  @IsIn(['principal', 'cotidiana'])
  casheaLine?: 'principal' | 'cotidiana';
}

export class CreateSalePaymentDto {
  @IsInt()
  @IsIn([
    PaymentMethod.Cash,
    PaymentMethod.PagoMovil,
    PaymentMethod.Transfer,
    PaymentMethod.Card,
    PaymentMethod.Mixed,
    PaymentMethod.Credit,
    PaymentMethod.Cashea,
  ])
  method: number;

  @IsNumber()
  amount: number;

  @IsString()
  currency: string;

  @IsOptional()
  @IsString()
  reference?: string;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CasheaPaymentMetaDto)
  meta?: CasheaPaymentMetaDto;
}

export class CreateSaleDto {
  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsUUID()
  clientMutationId?: string;

  @IsDateString()
  date: string;

  @IsNumber()
  amount: number;

  @IsNumber()
  amountUsd: number;

  @IsNumber()
  exchangeRate: number;

  @IsOptional()
  @IsInt()
  paymentMethod: number;

  @IsInt()
  status: number;

  @IsOptional()
  @IsUUID()
  idCustomer?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalTax?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalTaxUsd?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  @ValidateIf(
    (_dto: CreateSaleDto, value: unknown) =>
      value != null && Number(value) !== 0,
  )
  @IsIn([75, 100])
  withholdingPercentage?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  withholdingAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  withholdingAmountUsd?: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateSaleItemDto)
  items: CreateSaleItemDto[];

  @IsOptional()
  @IsUUID()
  registerSessionId?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateSalePaymentDto)
  payments?: CreateSalePaymentDto[];
}
