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
import { CompaniesService } from './companies.service';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { AssignCompanyUserDto } from './dto/assign-company-users.dto';
import {
  MinOrgLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { PlanLevel } from '../../common/decorators/plan-level.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

@Controller('companies')
@PlanLevel('profesional')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get('my')
  @PlanLevel('basico')
  @MinOrgLevel(ROLE_LEVEL.employee)
  findMine() {
    return this.companiesService.findMine();
  }

  @Post()
  @MinOrgLevel(ROLE_LEVEL.executive)
  create(@Body() dto: CreateCompanyDto) {
    return this.companiesService.create(dto);
  }

  @Get()
  @PlanLevel('basico')
  @MinOrgLevel(ROLE_LEVEL.manager)
  async findAll(@Query() pagination: PaginationQueryDto) {
    return this.companiesService.findAll(pagination.page, pagination.limit);
  }

  @Get(':id/users')
  @MinOrgLevel(ROLE_LEVEL.executive)
  listCompanyUsers(@Param('id', ParseUUIDPipe) id: string) {
    return this.companiesService.listCompanyUsers(id);
  }

  @Post(':id/users')
  @MinOrgLevel(ROLE_LEVEL.executive)
  assignCompanyUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignCompanyUserDto,
  ) {
    return this.companiesService.assignCompanyUser(
      id,
      dto.userId,
      dto.isDefault ?? false,
    );
  }

  @Delete(':id/users/:userId')
  @MinOrgLevel(ROLE_LEVEL.executive)
  unassignCompanyUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.companiesService.unassignCompanyUser(id, userId);
  }

  @Get(':id')
  @PlanLevel('basico')
  @MinOrgLevel(ROLE_LEVEL.manager)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.companiesService.findOne(id);
  }

  @Patch(':id')
  @MinOrgLevel(ROLE_LEVEL.manager)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompanyDto,
  ) {
    return this.companiesService.update(id, dto);
  }

  @Delete(':id')
  @MinOrgLevel(ROLE_LEVEL.executive)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.companiesService.remove(id);
  }
}
