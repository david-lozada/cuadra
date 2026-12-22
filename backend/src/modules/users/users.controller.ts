import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
  Query,
  ForbiddenException,
  Put,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import {
  MinLevel,
  MinOrgLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AdminService } from '../admin/admin.service';
import { AssignUserCompaniesDto } from '../companies/dto/assign-company-users.dto';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly adminService: AdminService,
  ) {}

  @Post()
  @MinOrgLevel(ROLE_LEVEL.manager)
  async create(
    @Body() dto: CreateUserDto,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    if (impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
    return this.usersService.create(dto);
  }

  @Get()
  @MinOrgLevel(ROLE_LEVEL.manager)
  async findAll(@Query() pagination: PaginationQueryDto) {
    return this.usersService.findAll(pagination.page, pagination.limit);
  }

  @Get(':id/companies')
  @MinOrgLevel(ROLE_LEVEL.executive)
  listUserCompanies(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.listUserCompanies(id);
  }

  @Put(':id/companies')
  @MinOrgLevel(ROLE_LEVEL.executive)
  setUserCompanies(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignUserCompaniesDto,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    if (impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
    return this.usersService.setUserCompanies(id, dto);
  }

  @Get(':id')
  @MinOrgLevel(ROLE_LEVEL.manager)
  async findById(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.findById(id);
  }

  @Patch(':id')
  @MinOrgLevel(ROLE_LEVEL.manager)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser('id') actorId: string,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    if (impersonationSessionId && (id === actorId || dto.password)) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
    return this.usersService.update(id, dto, actorId);
  }

  @Delete(':id/permanent')
  @MinLevel(ROLE_LEVEL.master)
  async permanentDelete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') actorId: string,
    @CurrentUser('role') actorRole: string,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    if (impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
    return this.adminService.permanentlyDeleteUser(id, actorId, actorRole);
  }

  @Delete(':id')
  @MinOrgLevel(ROLE_LEVEL.executive)
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') actorId: string,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    if (impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
    return this.usersService.delete(id, actorId);
  }
}
