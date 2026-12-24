import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { DiscountCodeService } from '../subscriptions/discount-code.service';
import { AdminApprovalsService } from './admin-approvals.service';
import { CreateDiscountCodeDto } from './dto/create-discount-code.dto';
import { UpdateDiscountCodeDto } from './dto/update-discount-code.dto';
import {
  MinLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

@Controller('admin/discount-codes')
export class AdminDiscountCodesController {
  constructor(
    private readonly discountCodes: DiscountCodeService,
    private readonly approvalsService: AdminApprovalsService,
  ) {}

  @Get()
  @MinLevel(ROLE_LEVEL.admin)
  findAll(@Query() pagination: PaginationQueryDto) {
    return this.discountCodes.listAdmin(pagination.page, pagination.limit);
  }

  @Get(':id/redemptions')
  @MinLevel(ROLE_LEVEL.admin)
  listRedemptions(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() pagination: PaginationQueryDto,
  ) {
    return this.discountCodes.listRedemptions(
      id,
      pagination.page,
      pagination.limit,
    );
  }

  @Get(':id')
  @MinLevel(ROLE_LEVEL.admin)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.discountCodes.findOneAdmin(id);
  }

  @Post()
  @MinLevel(ROLE_LEVEL.master)
  async create(
    @Body() dto: CreateDiscountCodeDto,
    @CurrentUser('id') userId: string,
  ) {
    const result = await this.discountCodes.create(dto, userId);
    await this.approvalsService.log({
      action: 'CREATE_DISCOUNT_CODE',
      entity: 'DiscountCode',
      entityId: result.id,
      description: `Created discount code "${result.code}"`,
      performedById: userId,
      metadata: {
        code: result.code,
        type: result.type,
        value: result.value,
        duration: result.duration,
      },
    });
    return { data: result };
  }

  @Patch(':id')
  @MinLevel(ROLE_LEVEL.master)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDiscountCodeDto,
    @CurrentUser('id') userId: string,
  ) {
    const before = await this.discountCodes.findOneAdmin(id);
    const result = await this.discountCodes.update(id, dto);
    await this.approvalsService.log({
      action: 'UPDATE_DISCOUNT_CODE',
      entity: 'DiscountCode',
      entityId: id,
      description: `Updated discount code "${result.code}"`,
      performedById: userId,
      metadata: {
        oldValues: {
          type: before.type,
          value: before.value,
          duration: before.duration,
          isActive: before.isActive,
          maxRedemptions: before.maxRedemptions,
          maxPerOrg: before.maxPerOrg,
        },
        newValues: {
          type: result.type,
          value: result.value,
          duration: result.duration,
          isActive: result.isActive,
          maxRedemptions: result.maxRedemptions,
          maxPerOrg: result.maxPerOrg,
        },
      },
    });
    return { data: result };
  }
}
