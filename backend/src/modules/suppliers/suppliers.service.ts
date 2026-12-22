import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../../modules/tenant/context.service';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class SuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contextService: ContextService,
  ) {}

  async create(dto: CreateSupplierDto) {
    const ctx = this.contextService?.getCurrent();
    const orgId = ctx?.organizationId;
    const supplier = await this.prisma.supplier.create({
      data: {
        companyName: dto.companyName,
        businessName: dto.businessName,
        fiscalAddress: dto.fiscalAddress,
        taxId: dto.taxId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        address: dto.address,
        phoneNumber: dto.phoneNumber,
        email: dto.email,
        taxWithholdingAgent: dto.taxWithholdingAgent,
        organizationId: orgId!,
      },
    });
    return { data: supplier, message: 'SUPPLIER.CREATED' };
  }

  async findAll(page = 1, limit = 20, search?: string, isActive?: string) {
    const skip = (page - 1) * limit;
    const where: Prisma.SupplierWhereInput =
      isActive === 'all'
        ? {}
        : isActive === 'false'
          ? { available: false }
          : { available: true };
    if (search) {
      where.companyName = { contains: search };
    }
    const [data, total] = await Promise.all([
      this.prisma.supplier.findMany({
        where,
        skip,
        take: limit,
        orderBy: { companyName: 'asc' },
      }),
      this.prisma.supplier.count({ where }),
    ]);
    return { data, total, page, limit };
  }

  async findOne(id: string) {
    const supplier = await this.prisma.supplier.findUnique({ where: { id } });
    if (!supplier) throw new NotFoundException('SUPPLIER.NOT_FOUND');
    return supplier;
  }

  async update(id: string, dto: UpdateSupplierDto) {
    await this.findOne(id);
    const supplier = await this.prisma.supplier.update({
      where: { id },
      data: dto,
    });
    return { data: supplier, message: 'SUPPLIER.UPDATED' };
  }

  async remove(id: string) {
    const supplier = await this.findOne(id);
    await this.prisma.supplier.update({
      where: { id },
      data: { available: false },
    });
    return { data: supplier, message: 'SUPPLIER.DELETED' };
  }
}
