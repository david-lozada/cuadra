import {
  ConflictException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AppException } from '../../common/errors';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CacheService } from '../../shared/cache/cache.service';
import { ContextService } from '../../modules/tenant/context.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import {
  BulkImportProductRowDto,
  BulkImportProductsDto,
  BulkImportResult,
} from './dto/bulk-import-products.dto';
import { Prisma } from '@prisma/client';
import { PLAN_ORDER } from '../../common/plans/plan-catalog';
import { companyStockWhere } from '../companies/company-scope';
import { assertBatchAssignmentAllowed } from '../stocks/batch-assignment';
import {
  recordMovement,
  StockMovementType,
  StockReferenceType,
} from '../stocks/stock-movement';
import {
  BARCODE_GENERATE_MAX_ATTEMPTS,
  buildInternalEan13,
  normalizeProductCode,
  randomNineDigits,
} from './barcode';

const PRODUCTS_CACHE_TTL = 300;

export interface ProductWithStock {
  id: string;
  code: string;
  name: string;
  price: number;
  dollarPrice: number | null;
  baseCost: number | null;
  minStock: number;
  available: boolean;
  organizationId: string;
  tax?: { id: string; name: string | null; percentage: number } | null;
  brand?: { id: string; name: string } | null;
  category?: { id: string; name: string } | null;
  stocks: { existence: number }[];
  stock: number;
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contextService: ContextService,
    private readonly cache: CacheService,
  ) {}

  private productsListPrefix(orgId: string) {
    return `products:list:${orgId}:`;
  }

  private async invalidateProductListCache() {
    const orgId = this.contextService?.getCurrent()?.organizationId;
    if (!orgId) return;
    await this.cache.delByPrefix(this.productsListPrefix(orgId));
  }

  private async findProductByCode(
    code: string,
    options?: { activeOnly?: boolean; excludeId?: string },
  ) {
    const normalized = normalizeProductCode(code);
    if (!normalized) return null;
    return this.prisma.product.findFirst({
      where: {
        code: { equals: normalized, mode: 'insensitive' },
        ...(options?.activeOnly ? { available: true } : {}),
        ...(options?.excludeId ? { id: { not: options.excludeId } } : {}),
      },
      select: { id: true, code: true },
    });
  }

  private async assertUniqueActiveCode(code: string, excludeId?: string) {
    const duplicate = await this.findProductByCode(code, {
      activeOnly: true,
      excludeId,
    });
    if (duplicate) {
      throw new ConflictException('PRODUCT.CODE_EXISTS');
    }
  }

  async generateBarcode() {
    for (
      let attempt = 0;
      attempt < BARCODE_GENERATE_MAX_ATTEMPTS;
      attempt += 1
    ) {
      const code = buildInternalEan13(randomNineDigits());
      const existing = await this.findProductByCode(code);
      if (!existing) {
        return { code, format: 'EAN13' as const };
      }
    }
    throw new ConflictException('PRODUCT.BARCODE_GENERATE_FAILED');
  }

  private async enrichWithPvp(
    dto: CreateProductDto | UpdateProductDto,
    existingPrice?: number,
  ): Promise<void> {
    const record = dto as Record<string, unknown>;
    const baseCost = record.baseCost;
    const margin = record.margin;
    const hasExplicitDollarPrice =
      'dollarPrice' in dto && dto.dollarPrice !== undefined;

    if (baseCost != null && margin != null) {
      const computed = Number(baseCost) * (1 + Number(margin) / 100);
      if (!hasExplicitDollarPrice) {
        record.dollarPrice = computed;
      }
    }

    const missingPrice =
      !('price' in dto) || dto.price === undefined || dto.price === null;
    const currentDollarPrice = hasExplicitDollarPrice
      ? dto.dollarPrice
      : (record.dollarPrice as number | undefined);

    const incomingPrice =
      'price' in dto && dto.price !== undefined && dto.price !== null
        ? Number(dto.price)
        : undefined;
    const needsVesFromUsd =
      currentDollarPrice != null &&
      currentDollarPrice > 0 &&
      (missingPrice || incomingPrice === 0);

    if (needsVesFromUsd) {
      const orgId = this.contextService?.getCurrent()?.organizationId;
      const latest = orgId
        ? await this.prisma.exchangeRateDay.findFirst({
            where: { organizationId: orgId },
            orderBy: { date: 'desc' },
          })
        : null;
      const rate = latest?.rateBcvUsd != null ? Number(latest.rateBcvUsd) : 0;
      if (rate > 0) {
        record.price = Number(currentDollarPrice) * rate;
      } else if (existingPrice != null && existingPrice > 0) {
        record.price = existingPrice;
      } else {
        throw new AppException('PRODUCT_003', HttpStatus.BAD_REQUEST);
      }
    }
  }

  private async assertInitialStockRefs(
    initialSupplierId?: string,
    initialBatchId?: string,
  ) {
    if (initialSupplierId) {
      const supplier = await this.prisma.supplier.findFirst({
        where: { id: initialSupplierId, deletedAt: null },
        select: { id: true },
      });
      if (!supplier) {
        throw new AppException('STOCK_002', HttpStatus.BAD_REQUEST);
      }
    }
    if (initialBatchId) {
      const batch = await this.prisma.batch.findFirst({
        where: { id: initialBatchId, deletedAt: null },
        select: { id: true },
      });
      if (!batch) {
        throw new AppException('STOCK_003', HttpStatus.BAD_REQUEST);
      }
    }
  }

  async create(dto: CreateProductDto) {
    const ctx = this.contextService?.getCurrent();
    const { initialStock, initialSupplierId, initialBatchId, ...productDto } =
      dto;
    productDto.code = normalizeProductCode(productDto.code);
    await this.assertUniqueActiveCode(productDto.code);
    await this.enrichWithPvp(productDto);
    assertBatchAssignmentAllowed(ctx, initialBatchId);
    await this.assertInitialStockRefs(initialSupplierId, initialBatchId);

    const product = await this.persistNewProduct(
      productDto,
      initialStock,
      initialSupplierId,
      initialBatchId,
    );
    await this.invalidateProductListCache();
    return { data: product, message: 'PRODUCT.CREATED' };
  }

  private canCreateCatalogEntries(): boolean {
    const ctx = this.contextService?.getCurrent();
    if (ctx?.isSuperAdmin || ctx?.systemRole === 'master') return true;
    const planName = ctx?.plan?.name;
    const current = planName ? PLAN_ORDER[planName] : undefined;
    return current !== undefined && current >= PLAN_ORDER.negocio;
  }

  private importErrorMessage(error: unknown): string {
    if (error instanceof ConflictException) {
      return typeof error.message === 'string'
        ? error.message
        : 'PRODUCT.CODE_EXISTS';
    }
    if (error instanceof AppException) {
      return error.errorCode;
    }
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return 'PRODUCT.IMPORT_ROW_FAILED';
  }

  private async resolveCatalogId(
    kind: 'category' | 'brand',
    rawName: string | undefined,
    createMissing: boolean,
  ): Promise<string | undefined> {
    const name = rawName?.trim();
    if (!name) return undefined;
    const orgId = this.contextService?.getCurrent()?.organizationId;
    if (!orgId) return undefined;

    if (kind === 'category') {
      const existing = await this.prisma.category.findFirst({
        where: {
          organizationId: orgId,
          name: { equals: name, mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (existing) return existing.id;
      if (!createMissing || !this.canCreateCatalogEntries()) return undefined;
      try {
        const created = await this.prisma.category.create({
          data: { name, organizationId: orgId },
        });
        return created.id;
      } catch (error) {
        const raced = await this.prisma.category.findFirst({
          where: {
            organizationId: orgId,
            name: { equals: name, mode: 'insensitive' },
          },
          select: { id: true },
        });
        if (raced) return raced.id;
        throw error;
      }
    }

    const existingBrand = await this.prisma.brand.findFirst({
      where: {
        organizationId: orgId,
        name: { equals: name, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (existingBrand) return existingBrand.id;
    if (!createMissing || !this.canCreateCatalogEntries()) return undefined;
    const createdBrand = await this.prisma.brand.create({
      data: { name, organizationId: orgId },
    });
    return createdBrand.id;
  }

  private async persistNewProduct(
    productDto: Omit<
      CreateProductDto,
      'initialStock' | 'initialSupplierId' | 'initialBatchId'
    >,
    initialStock?: number,
    initialSupplierId?: string,
    initialBatchId?: string,
  ) {
    const ctx = this.contextService?.getCurrent();
    const orgId = ctx?.organizationId;
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          ...productDto,
          organizationId: orgId!,
        } as unknown as Prisma.ProductCreateInput,
        include: { tax: true, brand: true, category: true },
      });

      if (initialStock != null && initialStock > 0) {
        const stock = await tx.stock.create({
          data: {
            idProduct: created.id,
            idSupplier: initialSupplierId,
            idBatch: initialBatchId,
            existence: 0,
            organizationId: orgId!,
            companyId: ctx?.companyId,
          },
        });
        await recordMovement(tx, {
          organizationId: orgId!,
          productId: created.id,
          stockId: stock.id,
          type: StockMovementType.Entry,
          quantity: initialStock,
          referenceType: StockReferenceType.Stock,
          referenceId: stock.id,
          observation: 'Saldo inicial',
        });
        return tx.product.findUniqueOrThrow({
          where: { id: created.id },
          include: { tax: true, brand: true, category: true },
        });
      }

      return created;
    });
  }

  async bulkImport(dto: BulkImportProductsDto): Promise<BulkImportResult> {
    const duplicateMode = dto.duplicateMode ?? 'skip';
    const createMissing = dto.createMissingCatalog !== false;
    const result: BulkImportResult = {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
    };
    const seenCodes = new Set<string>();

    for (let index = 0; index < dto.rows.length; index += 1) {
      const row = dto.rows[index];
      const rowNumber = row.row ?? index + 1;
      const providedCode = row.code ? normalizeProductCode(row.code) : '';
      try {
        await this.importOneRow(
          row,
          rowNumber,
          providedCode,
          duplicateMode,
          createMissing,
          seenCodes,
          result,
        );
      } catch (error) {
        result.errors.push({
          row: rowNumber,
          code: providedCode || undefined,
          message: this.importErrorMessage(error),
        });
      }
    }

    if (result.created > 0 || result.updated > 0) {
      await this.invalidateProductListCache();
    }
    return result;
  }

  private async importOneRow(
    row: BulkImportProductRowDto,
    rowNumber: number,
    providedCode: string,
    duplicateMode: 'skip' | 'update',
    createMissing: boolean,
    seenCodes: Set<string>,
    result: BulkImportResult,
  ) {
    const name = row.name?.trim() ?? '';
    if (!name) {
      result.errors.push({
        row: rowNumber,
        code: providedCode || undefined,
        message: 'PRODUCT.IMPORT_NAME_REQUIRED',
      });
      return;
    }
    if (
      row.dollarPrice === undefined ||
      row.dollarPrice === null ||
      !Number.isFinite(Number(row.dollarPrice)) ||
      Number(row.dollarPrice) < 0
    ) {
      result.errors.push({
        row: rowNumber,
        code: providedCode || undefined,
        message: 'PRODUCT.IMPORT_PRICE_INVALID',
      });
      return;
    }
    if (
      row.initialStock !== undefined &&
      (!Number.isInteger(row.initialStock) || row.initialStock < 0)
    ) {
      result.errors.push({
        row: rowNumber,
        code: providedCode || undefined,
        message: 'PRODUCT.IMPORT_STOCK_INVALID',
      });
      return;
    }

    let code = providedCode;
    if (!code) {
      const generated = await this.generateBarcode();
      code = generated.code;
    }

    const codeKey = code.toLowerCase();
    const existing = await this.prisma.product.findFirst({
      where: {
        code: { equals: code, mode: 'insensitive' },
        available: true,
      },
      select: { id: true, code: true, name: true, price: true },
    });

    if (existing || seenCodes.has(codeKey)) {
      if (duplicateMode === 'skip' || !existing) {
        result.skipped += 1;
        result.errors.push({
          row: rowNumber,
          code,
          message: 'PRODUCT.CODE_EXISTS',
        });
        return;
      }

      const updateDto: UpdateProductDto = {
        name,
        dollarPrice: Number(row.dollarPrice),
        baseCost: row.costUsd ?? 0,
        ...(row.margin !== undefined ? { margin: row.margin } : {}),
        ...(row.minStock !== undefined ? { minStock: row.minStock } : {}),
        ...(row.available !== undefined ? { available: row.available } : {}),
      };
      const idCategory = await this.resolveCatalogId(
        'category',
        row.categoryName,
        createMissing,
      );
      const idBrand = await this.resolveCatalogId(
        'brand',
        row.brandName,
        createMissing,
      );
      if (idCategory) updateDto.idCategory = idCategory;
      if (idBrand) updateDto.idBrand = idBrand;
      await this.enrichWithPvp(updateDto, Number(existing.price));
      if (updateDto.price === undefined) {
        updateDto.price = Number(existing.price);
      }
      await this.prisma.product.update({
        where: { id: existing.id },
        data: updateDto,
      });
      result.updated += 1;
      seenCodes.add(codeKey);
      return;
    }

    const idCategory = await this.resolveCatalogId(
      'category',
      row.categoryName,
      createMissing,
    );
    const idBrand = await this.resolveCatalogId(
      'brand',
      row.brandName,
      createMissing,
    );
    const createDto: CreateProductDto = {
      code,
      name,
      price: 0,
      dollarPrice: Number(row.dollarPrice),
      baseCost: row.costUsd ?? 0,
      margin: row.margin ?? 20,
      minStock: row.minStock,
      available: row.available ?? true,
      ...(idCategory ? { idCategory } : {}),
      ...(idBrand ? { idBrand } : {}),
    };
    await this.enrichWithPvp(createDto);
    if (createDto.price === undefined || createDto.price === null) {
      createDto.price = 0;
    }
    await this.persistNewProduct(createDto, row.initialStock);
    seenCodes.add(codeKey);
    result.created += 1;
  }

  async findAll(
    page = 1,
    limit = 20,
    search?: string,
    includeUnavailable = false,
  ) {
    const orgId = this.contextService?.getCurrent()?.organizationId;
    const companyId = this.contextService?.getCurrent()?.companyId ?? 'all';
    const cacheKey =
      orgId && !search
        ? `${this.productsListPrefix(orgId)}${companyId}:${page}:${limit}:${includeUnavailable ? 'all' : 'active'}`
        : null;

    if (cacheKey) {
      const cached = await this.cache.get<{
        data: unknown;
        total: number;
        page: number;
        limit: number;
      }>(cacheKey);
      if (cached) return cached;
    }

    const skip = (page - 1) * limit;
    const where: Prisma.ProductWhereInput = includeUnavailable
      ? {}
      : { available: true };
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { code: { contains: search } },
      ];
    }
    const [data, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: { tax: true, brand: true, category: true },
        skip,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);
    const result = { data, total, page, limit };
    if (cacheKey) {
      await this.cache.set(cacheKey, result, PRODUCTS_CACHE_TTL);
    }
    return result;
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { tax: true, brand: true, category: true },
    });
    if (!product) throw new NotFoundException('PRODUCT.NOT_FOUND');
    return product;
  }

  async update(id: string, dto: UpdateProductDto) {
    const existing = await this.findOne(id);
    if (dto.code !== undefined) {
      dto.code = normalizeProductCode(dto.code);
      await this.assertUniqueActiveCode(dto.code, id);
    }
    await this.enrichWithPvp(dto, Number(existing.price));
    const product = await this.prisma.product.update({
      where: { id },
      data: dto,
      include: { tax: true, brand: true, category: true },
    });
    await this.invalidateProductListCache();
    return { data: product, message: 'PRODUCT.UPDATED' };
  }

  async remove(id: string) {
    const product = await this.findOne(id);
    await this.prisma.product.update({
      where: { id },
      data: { available: false },
    });
    await this.invalidateProductListCache();
    return { data: product, message: 'PRODUCT.DELETED' };
  }

  async findAllWithStock(page = 1, limit = 20, includeUnavailable = false) {
    const orgId = this.contextService.getCurrent()?.organizationId;
    if (!orgId) throw new Error('No organization context');
    const skip = (page - 1) * limit;
    const where = includeUnavailable
      ? { organizationId: orgId }
      : { organizationId: orgId, available: true };
    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: {
          tax: true,
          brand: true,
          category: true,
          stocks: {
            where: companyStockWhere(
              this.contextService.getCurrent()?.companyId,
            ),
          },
        },
        skip,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    const data: ProductWithStock[] = products.map((product) => ({
      ...product,
      price: Number(product.price),
      dollarPrice:
        product.dollarPrice == null ? null : Number(product.dollarPrice),
      baseCost: product.baseCost == null ? null : Number(product.baseCost),
      minStock: product.minStock ?? 5,
      stock: product.stocks.reduce(
        (sum: number, s: { existence: number }) => sum + s.existence,
        0,
      ),
    }));

    return { data, total, page, limit };
  }
}
