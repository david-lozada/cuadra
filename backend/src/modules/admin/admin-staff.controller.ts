import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  ParseUUIDPipe,
  Query,
  ForbiddenException,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminApprovalsService } from './admin-approvals.service';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import {
  MinLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

@Controller('admin/staff')
export class AdminStaffController {
  constructor(
    private readonly adminService: AdminService,
    private readonly approvalsService: AdminApprovalsService,
  ) {}

  @Post()
  @MinLevel(ROLE_LEVEL.admin)
  async create(
    @Body() dto: CreateStaffDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    const result = await this.adminService.createStaff(dto, actorRole);
    await this.approvalsService.log({
      action: 'CREATE_ADMIN_USER',
      entity: 'User',
      entityId: result.data.id,
      description: `Created platform staff "${result.data.userName}" (${result.data.email})`,
      performedById: userId,
      metadata: {
        userName: result.data.userName,
        email: result.data.email,
        role: result.data.role,
      },
    });
    return result;
  }

  @Get()
  @MinLevel(ROLE_LEVEL.admin)
  findAll(@Query() query: PaginationQueryDto) {
    return this.adminService.findAllStaff(
      query.page,
      query.limit,
      query.isActive,
    );
  }

  @Get(':id')
  @MinLevel(ROLE_LEVEL.admin)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.findOneStaff(id);
  }

  @Patch(':id')
  @MinLevel(ROLE_LEVEL.admin)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    const before = await this.adminService.findOneStaff(id);
    const result = await this.adminService.updateStaff(
      id,
      dto,
      actorRole,
      userId,
    );
    await this.approvalsService.log({
      action: 'UPDATE_ADMIN_USER',
      entity: 'User',
      entityId: id,
      description: `Updated platform staff "${result.data.userName}"`,
      performedById: userId,
      metadata: {
        oldValues: { isActive: before.isActive, idRole: before.idRole },
        newValues: {
          isActive: result.data.isActive,
          idRole: result.data.idRole,
        },
      },
    });
    return result;
  }

  @Delete(':id/permanent')
  @MinLevel(ROLE_LEVEL.master)
  async permanentRemove(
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
    const before = await this.adminService.findOneStaff(id);
    const result = await this.adminService.permanentlyDeleteStaff(
      id,
      actorId,
      actorRole,
    );
    await this.approvalsService.log({
      action: 'PERMANENT_DELETE_ADMIN_USER',
      entity: 'User',
      entityId: id,
      description: `Permanently deleted staff "${before.userName}" (${before.email})`,
      performedById: actorId,
      metadata: {
        userName: before.userName,
        email: before.email,
        role: before.role?.slug,
      },
    });
    return result;
  }

  @Delete(':id')
  @MinLevel(ROLE_LEVEL.master)
  remove(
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
    return this.adminService.deactivateStaff(id, actorId, actorRole);
  }
}
