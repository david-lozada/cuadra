import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { BulkImportProductsDto } from './dto/bulk-import-products.dto';
import {
  MinOrgLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { PlanLevel } from '../../common/decorators/plan-level.decorator';
import { ProductsQueryDto } from './dto/products-query.dto';

@Controller('products')
@PlanLevel('basico')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @MinOrgLevel(ROLE_LEVEL.manager)
  create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @Post('bulk-import')
  @MinOrgLevel(ROLE_LEVEL.manager)
  bulkImport(@Body() dto: BulkImportProductsDto) {
    return this.productsService.bulkImport(dto);
  }

  @Get('generate-barcode')
  @MinOrgLevel(ROLE_LEVEL.manager)
  generateBarcode() {
    return this.productsService.generateBarcode();
  }

  @Get()
  @PlanLevel('basico')
  @MinOrgLevel(ROLE_LEVEL.employee)
  async findAll(@Query() query: ProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const includeUnavailable = query.includeUnavailable === true;
    if (query.includeStock === true) {
      return this.productsService.findAllWithStock(
        page,
        limit,
        includeUnavailable,
      );
    }
    return this.productsService.findAll(
      page,
      limit,
      query.search,
      includeUnavailable,
    );
  }

  @Get(':id')
  @PlanLevel('basico')
  @MinOrgLevel(ROLE_LEVEL.employee)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.findOne(id);
  }

  @Patch(':id')
  @MinOrgLevel(ROLE_LEVEL.manager)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.update(id, dto);
  }

  @Delete(':id')
  @MinOrgLevel(ROLE_LEVEL.executive)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.remove(id);
  }
}
