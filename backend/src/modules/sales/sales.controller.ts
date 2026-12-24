import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { SalesService } from './sales.service';
import { PublicReceiptsService } from './public-receipts.service';
import { CreateSaleDto } from './dto/create-sale.dto';
import { UpdateSaleDto } from './dto/update-sale.dto';
import {
  MinOrgLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { PlanLevel } from '../../common/decorators/plan-level.decorator';
import { SalesListQueryDto } from './dto/sales-list-query.dto';
import { AnnulSaleDto } from './dto/annul-sale.dto';

@Controller('sales')
@MinOrgLevel(ROLE_LEVEL.employee)
@PlanLevel('basico')
export class SalesController {
  constructor(
    private readonly salesService: SalesService,
    private readonly publicReceipts: PublicReceiptsService,
  ) {}

  @Post()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async create(@Body() dto: CreateSaleDto) {
    return this.salesService.create(dto);
  }

  @Get()
  async findAll(@Query() query: SalesListQueryDto) {
    return this.salesService.findAll(query);
  }

  @Post(':id/share-token')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async shareToken(@Param('id', ParseUUIDPipe) id: string) {
    return this.publicReceipts.ensureShareToken(id);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.salesService.findOne(id);
  }

  @Patch(':id')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSaleDto,
  ) {
    return this.salesService.update(id, dto);
  }

  @Post(':id/issue')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async issue(@Param('id', ParseUUIDPipe) id: string) {
    return this.salesService.issue(id);
  }

  @Post(':id/annul')
  @MinOrgLevel(ROLE_LEVEL.manager)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async annul(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AnnulSaleDto,
  ) {
    return this.salesService.annul(id, dto.reason);
  }

  @Delete(':id')
  @MinOrgLevel(ROLE_LEVEL.executive)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.salesService.remove(id);
  }
}
