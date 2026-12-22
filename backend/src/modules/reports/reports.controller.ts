import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import type { Request } from 'express';
import { ReportsService } from './reports.service';
import { GenerateReportDto } from './dto/generate-report.dto';
import { ReportQueryDto } from './dto/report-query.dto';
import { DynamicReportQueryDto } from './dto/dynamic-report-query.dto';
import {
  CreateSavedReportDto,
  UpdateSavedReportDto,
} from './dto/saved-report.dto';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  MinOrgLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { PlanLevel } from '../../common/decorators/plan-level.decorator';

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    orgId: string;
    orgRole: string;
  };
}

@Controller('reports')
@PlanLevel('negocio')
@MinOrgLevel(ROLE_LEVEL.manager)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post()
  @MinOrgLevel(ROLE_LEVEL.manager)
  generate(@Body() dto: GenerateReportDto, @Req() req: AuthenticatedRequest) {
    const userId = req.user?.id ?? 'unknown';
    return this.reportsService.generate(dto, userId);
  }

  @Get()
  @MinOrgLevel(ROLE_LEVEL.manager)
  findAll(@Query() query: ReportQueryDto) {
    return this.reportsService.findAll(query);
  }

  @Get('types')
  @MinOrgLevel(ROLE_LEVEL.manager)
  getTypes() {
    return this.reportsService.getTypes();
  }

  @Get('dynamic/catalog')
  @PlanLevel('profesional')
  @MinOrgLevel(ROLE_LEVEL.manager)
  getDynamicCatalog() {
    return this.reportsService.getDynamicCatalog();
  }

  @Post('dynamic/query')
  @PlanLevel('profesional')
  @MinOrgLevel(ROLE_LEVEL.manager)
  queryDynamic(@Body() dto: DynamicReportQueryDto) {
    return this.reportsService.queryDynamic(dto);
  }

  @Get('saved')
  @PlanLevel('profesional')
  @MinOrgLevel(ROLE_LEVEL.manager)
  listSaved(@Query() query: PaginationQueryDto) {
    return this.reportsService.listSaved(query);
  }

  @Post('saved')
  @PlanLevel('profesional')
  @MinOrgLevel(ROLE_LEVEL.manager)
  createSaved(
    @Body() dto: CreateSavedReportDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const userId = req.user?.id ?? 'unknown';
    return this.reportsService.createSaved(dto, userId);
  }

  @Get('saved/:id')
  @PlanLevel('profesional')
  @MinOrgLevel(ROLE_LEVEL.manager)
  getSaved(@Param('id', ParseUUIDPipe) id: string) {
    return this.reportsService.getSaved(id);
  }

  @Patch('saved/:id')
  @PlanLevel('profesional')
  @MinOrgLevel(ROLE_LEVEL.manager)
  updateSaved(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSavedReportDto,
  ) {
    return this.reportsService.updateSaved(id, dto);
  }

  @Delete('saved/:id')
  @PlanLevel('profesional')
  @MinOrgLevel(ROLE_LEVEL.manager)
  removeSaved(@Param('id', ParseUUIDPipe) id: string) {
    return this.reportsService.removeSaved(id);
  }

  @Get(':id')
  @MinOrgLevel(ROLE_LEVEL.manager)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.reportsService.findOne(id);
  }

  @Delete(':id')
  @MinOrgLevel(ROLE_LEVEL.executive)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.reportsService.remove(id);
  }
}
