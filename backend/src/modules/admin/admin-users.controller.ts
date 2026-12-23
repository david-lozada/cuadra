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
import { CreateAdminUserDto } from './dto/create-admin-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import {
  MinLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FindAdminUsersQueryDto } from './dto/find-admin-users-query.dto';

@Controller('admin/users')
export class AdminUsersController {
  constructor(
    private readonly adminService: AdminService,
    private readonly approvalsService: AdminApprovalsService,
  ) {}

  @Post()
  @MinLevel(ROLE_LEVEL.admin)
  async create(
    @Body() dto: CreateAdminUserDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    const result = await this.adminService.createUser(dto, actorRole);
    await this.approvalsService.log({
      action: 'CREATE_ADMIN_USER',
      entity: 'User',
      entityId: result.data.id,
      description: `Created admin user "${result.data.userName}" (${result.data.email})`,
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
  @MinLevel(ROLE_LEVEL.support)
  findAll(@Query() query: FindAdminUsersQueryDto) {
    return this.adminService.findAllUsers(
      query.page,
      query.limit,
      query.isActive,
      query.organizationId,
      query.status,
      query.search,
    );
  }

  @Get(':id')
  @MinLevel(ROLE_LEVEL.admin)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.findOneUser(id);
  }

  @Post(':id/archive')
  @MinLevel(ROLE_LEVEL.admin)
  async archive(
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
    const result = await this.adminService.archiveUser(id, actorId, actorRole);
    await this.approvalsService.log({
      action: 'ARCHIVE_USER',
      entity: 'User',
      entityId: id,
      description: `Archived user "${result.data.userName}" (${result.data.email})`,
      performedById: actorId,
      metadata: {
        userName: result.data.userName,
        email: result.data.email,
      },
    });
    return result;
  }

  @Post(':id/restore')
  @MinLevel(ROLE_LEVEL.admin)
  async restore(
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
    const result = await this.adminService.restoreUser(id, actorId, actorRole);
    await this.approvalsService.log({
      action: 'RESTORE_USER',
      entity: 'User',
      entityId: id,
      description: `Restored user "${result.data.userName}" (${result.data.email})`,
      performedById: actorId,
      metadata: {
        userName: result.data.userName,
        email: result.data.email,
      },
    });
    return result;
  }

  @Post(':id/reset-password')
  @MinLevel(ROLE_LEVEL.admin)
  async resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') actorRole: string,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    if (impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
    const result = await this.adminService.requestUserPasswordReset(
      id,
      actorRole,
    );
    await this.approvalsService.log({
      action: 'RESET_USER_PASSWORD',
      entity: 'User',
      entityId: id,
      description: `Sent password reset link to "${result.data.userName}" (${result.data.email})`,
      performedById: userId,
      metadata: {
        userName: result.data.userName,
        email: result.data.email,
      },
    });
    return result;
  }

  @Patch(':id')
  @MinLevel(ROLE_LEVEL.admin)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    const before = await this.adminService.findOneUser(id);
    const result = await this.adminService.updateUser(
      id,
      dto,
      actorRole,
      userId,
    );
    await this.approvalsService.log({
      action: 'UPDATE_ADMIN_USER',
      entity: 'User',
      entityId: id,
      description: `Updated admin user "${result.data.userName}"`,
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
    const before = await this.adminService.findOneUser(id);
    const result = await this.adminService.permanentlyDeleteUser(
      id,
      actorId,
      actorRole,
    );
    await this.approvalsService.log({
      action: 'PERMANENT_DELETE_ADMIN_USER',
      entity: 'User',
      entityId: id,
      description: `Permanently deleted user "${before.userName}" (${before.email})`,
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
    return this.adminService.deactivateUser(id, actorId, actorRole);
  }
}
