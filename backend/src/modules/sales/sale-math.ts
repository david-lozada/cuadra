import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/errors';
import { PaymentMethod } from '../../common/types/payment-method';
import type { CreateSaleDto, CreateSaleItemDto } from './dto/create-sale.dto';

export const SALE_MATH_TOLERANCE = 0.01;

export interface ProductTaxSnapshot {
  id: string;
  baseCost: number | null;
  taxName: string | null;
  taxPercentage: number | null;
}

export interface RecalculatedSaleLine {
  productId: string;
  quantity: number;
  unitPrice: number;
  unitPriceUsd: number;
  subtotal: number;
  subtotalUsd: number;
  taxName: string | null;
  taxPercentage: number;
  taxAmount: number;
  taxAmountUsd: number;
  unitCostUsd: number | null;
  observation?: string;
}

export interface RecalculatedSale {
  amount: number;
  amountUsd: number;
  totalTax: number;
  totalTaxUsd: number;
  withholdingAmount: number;
  withholdingAmountUsd: number;
  netDue: number;
  items: RecalculatedSaleLine[];
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function amountsClose(
  left: number,
  right: number,
  tolerance = SALE_MATH_TOLERANCE,
): boolean {
  return Math.abs(left - right) <= tolerance;
}

function lineTaxPercentage(
  item: CreateSaleItemDto,
  product: ProductTaxSnapshot | undefined,
): number {
  if (item.taxPercentage != null && Number.isFinite(item.taxPercentage)) {
    return Number(item.taxPercentage);
  }
  if (
    product?.taxPercentage != null &&
    Number.isFinite(product.taxPercentage)
  ) {
    return Number(product.taxPercentage);
  }
  return 0;
}

export function recalculateSaleMath(
  dto: CreateSaleDto,
  products: Map<string, ProductTaxSnapshot>,
): RecalculatedSale {
  const items: RecalculatedSaleLine[] = dto.items.map((item) => {
    const product = products.get(item.productId);
    const quantity = Number(item.quantity) || 0;
    const unitPrice = Number(item.unitPrice) || 0;
    const unitPriceUsd = Number(item.unitPriceUsd) || 0;
    const taxPercentage = lineTaxPercentage(item, product);
    const subtotal = round2(quantity * unitPrice);
    const subtotalUsd = round2(quantity * unitPriceUsd);
    const taxAmount = round2(subtotal * (taxPercentage / 100));
    const taxAmountUsd = round2(subtotalUsd * (taxPercentage / 100));
    return {
      productId: item.productId,
      quantity,
      unitPrice,
      unitPriceUsd,
      subtotal,
      subtotalUsd,
      taxName: item.taxName ?? product?.taxName ?? null,
      taxPercentage,
      taxAmount,
      taxAmountUsd,
      unitCostUsd:
        product?.baseCost != null && Number.isFinite(product.baseCost)
          ? Number(product.baseCost)
          : null,
      observation: item.observation,
    };
  });

  const amount = round2(items.reduce((sum, item) => sum + item.subtotal, 0));
  const amountUsd = round2(
    items.reduce((sum, item) => sum + item.subtotalUsd, 0),
  );
  const totalTax = round2(items.reduce((sum, item) => sum + item.taxAmount, 0));
  const totalTaxUsd = round2(
    items.reduce((sum, item) => sum + item.taxAmountUsd, 0),
  );
  const withholdingPercentage = Number(dto.withholdingPercentage ?? 0);
  const withholdingAmount =
    withholdingPercentage > 0
      ? round2(totalTax * (withholdingPercentage / 100))
      : 0;
  const withholdingAmountUsd =
    withholdingPercentage > 0
      ? round2(totalTaxUsd * (withholdingPercentage / 100))
      : 0;
  const netDue = round2(amount + totalTax - withholdingAmount);

  return {
    amount,
    amountUsd,
    totalTax,
    totalTaxUsd,
    withholdingAmount,
    withholdingAmountUsd,
    netDue,
    items,
  };
}

function paidInVes(dto: CreateSaleDto): number {
  const payments = dto.payments ?? [];
  return round2(
    payments
      .filter((payment) => payment.method !== PaymentMethod.Credit)
      .reduce((sum, payment) => {
        if (payment.currency === 'USD') {
          return sum + Number(payment.amount) * (Number(dto.exchangeRate) || 0);
        }
        return sum + Number(payment.amount);
      }, 0),
  );
}

export function assertClientSaleMath(
  dto: CreateSaleDto,
  computed: RecalculatedSale,
): void {
  if (!amountsClose(Number(dto.amount) || 0, computed.amount)) {
    throw new AppException('SALE_007', HttpStatus.BAD_REQUEST);
  }
  if (
    dto.totalTax != null &&
    !amountsClose(Number(dto.totalTax) || 0, computed.totalTax)
  ) {
    throw new AppException('SALE_007', HttpStatus.BAD_REQUEST);
  }
  if (
    dto.withholdingAmount != null &&
    Number(dto.withholdingPercentage ?? 0) > 0 &&
    !amountsClose(
      Number(dto.withholdingAmount) || 0,
      computed.withholdingAmount,
    )
  ) {
    throw new AppException('SALE_007', HttpStatus.BAD_REQUEST);
  }

  for (let index = 0; index < dto.items.length; index += 1) {
    const client = dto.items[index];
    const line = computed.items[index];
    if (!amountsClose(Number(client.subtotal) || 0, line.subtotal)) {
      throw new AppException('SALE_007', HttpStatus.BAD_REQUEST);
    }
    if (
      client.taxAmount != null &&
      !amountsClose(Number(client.taxAmount) || 0, line.taxAmount)
    ) {
      throw new AppException('SALE_007', HttpStatus.BAD_REQUEST);
    }
  }

  const payments = dto.payments ?? [];
  if (payments.length === 0) return;

  const paid = paidInVes(dto);
  if (paid - computed.netDue > SALE_MATH_TOLERANCE) {
    throw new AppException('SALE_007', HttpStatus.BAD_REQUEST);
  }
  const coversDue = amountsClose(paid, computed.netDue);
  const isCredit =
    dto.paymentMethod === PaymentMethod.Credit ||
    payments.some((payment) => payment.method === PaymentMethod.Credit);
  if (!coversDue && !isCredit && paid > SALE_MATH_TOLERANCE) {
    throw new AppException('SALE_007', HttpStatus.BAD_REQUEST);
  }
}
