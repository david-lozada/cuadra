import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../tenant/context.service';
import { AppException } from '../../common/errors';
import { SaleStatus } from '../../common/types/statuses';
import {
  generatePublicReceiptToken,
  isPublicReceiptToken,
  toPublicReceipt,
  type PublicReceipt,
} from './public-receipt';

const PUBLIC_RECEIPT_INCLUDE = {
  details: { include: { product: { select: { name: true } } } },
  payments: true,
  customer: { select: { firstName: true, lastName: true } },
  company: { select: { name: true, taxId: true } },
  organization: { select: { name: true, fiscalName: true, taxId: true } },
} as const;

@Injectable()
export class PublicReceiptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: ContextService,
  ) {}

  async ensureShareToken(saleId: string): Promise<{ publicToken: string }> {
    const orgId = this.context.getCurrent()?.organizationId;
    if (!orgId) throw new Error('No organization context');

    const companyId = this.context.getCurrent()?.companyId;
    const sale = await this.prisma.sale.findFirst({
      where: {
        id: saleId,
        organizationId: orgId,
        deletedAt: null,
        ...(companyId ? { companyId } : {}),
      },
      select: { id: true, status: true, publicToken: true },
    });

    if (!sale) {
      throw new AppException('SALE_002', HttpStatus.NOT_FOUND);
    }
    if ((sale.status ?? SaleStatus.DRAFT) !== SaleStatus.ISSUED) {
      throw new AppException('SALE_001', HttpStatus.FORBIDDEN);
    }
    if (sale.publicToken) {
      return { publicToken: sale.publicToken };
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      const publicToken = generatePublicReceiptToken();
      try {
        const updated = await this.prisma.sale.update({
          where: { id: sale.id },
          data: { publicToken },
          select: { publicToken: true },
        });
        if (updated.publicToken) {
          return { publicToken: updated.publicToken };
        }
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          continue;
        }
        throw error;
      }
    }

    throw new AppException('SALE_002', HttpStatus.NOT_FOUND);
  }

  async getPublicReceipt(token: string): Promise<PublicReceipt> {
    if (!isPublicReceiptToken(token)) {
      throw new AppException('SALE_002', HttpStatus.NOT_FOUND);
    }

    const sale = await this.prisma.sale.findFirst({
      where: {
        publicToken: token,
        deletedAt: null,
        status: SaleStatus.ISSUED,
      },
      include: PUBLIC_RECEIPT_INCLUDE,
    });

    if (!sale) {
      throw new AppException('SALE_002', HttpStatus.NOT_FOUND);
    }

    return toPublicReceipt(sale);
  }
}
