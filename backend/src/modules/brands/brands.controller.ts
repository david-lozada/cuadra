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
import { BrandsService } from './brands.service';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';
import {
  MinOrgLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { PlanLevel } from '../../common/decorators/plan-level.decorator';
import { ListBrandsQueryDto } from './dto/list-brands-query.dto';

@Controller('brands')
@PlanLevel('negocio')
export class BrandsController {
  constructor(private readonly brandsService: BrandsService) {}

  @Post()
  @MinOrgLevel(ROLE_LEVEL.manager)
  create(@Body() dto: CreateBrandDto) {
    return this.brandsService.create(dto);
  }

  @Get()
  @PlanLevel('basico')
  @MinOrgLevel(ROLE_LEVEL.employee)
  findAll(@Query() pagination?: ListBrandsQueryDto) {
    const includeUnavailable =
      pagination?.includeUnavailable === 'true' ||
      pagination?.includeUnavailable === '1';
    return this.brandsService.findAll(
      pagination?.page,
      pagination?.limit,
      includeUnavailable,
    );
  }

  @Get(':id')
  @PlanLevel('basico')
  @MinOrgLevel(ROLE_LEVEL.employee)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.brandsService.findOne(id);
  }

  @Patch(':id')
  @MinOrgLevel(ROLE_LEVEL.manager)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateBrandDto) {
    return this.brandsService.update(id, dto);
  }

  @Delete(':id')
  @MinOrgLevel(ROLE_LEVEL.executive)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.brandsService.remove(id);
  }
}
