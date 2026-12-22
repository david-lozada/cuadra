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
import { CreateOrgDto } from './dto/create-org.dto';
import { UpdateOrgDto } from './dto/update-org.dto';
import { AssignUserOrgDto } from './dto/assign-user-org.dto';
import {
  MinLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FindAdminOrgsQueryDto } from './dto/find-admin-orgs-query.dto';

@Controller('admin/orgs')
export class AdminOrgsController {
  constructor(
    private readonly adminService: AdminService,
    private readonly approvalsService: AdminApprovalsService,
  ) {}

  @Get()
  @MinLevel(ROLE_LEVEL.admin)
  findAll(@Query() query: FindAdminOrgsQueryDto) {
    return this.adminService.findAllOrgs(
      query.page,
      query.limit,
      query.isActive,
      query.status,
    );
  }

  @Get(':id')
  @MinLevel(ROLE_LEVEL.admin)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.findOneOrg(id);
  }

  @Post()
  @MinLevel(ROLE_LEVEL.admin)
  async create(@Body() dto: CreateOrgDto, @CurrentUser('id') userId: string) {
    const result = await this.adminService.createOrg(dto);
    await this.approvalsService.log({
      action: 'CREATE_ORG',
      entity: 'Organization',
      entityId: result.data.id,
      description: `Created organization "${result.data.name}"`,
      performedById: userId,
      metadata: {
        org: {
          name: result.data.name,
          slug: result.data.slug,
          planId: result.data.planId,
        },
      },
    });
    return result;
  }

  @Patch(':id')
  @MinLevel(ROLE_LEVEL.admin)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrgDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    const before = await this.adminService.findOneOrg(id);
    const result = await this.adminService.updateOrg(id, dto, actorRole);
    await this.approvalsService.log({
      action: 'UPDATE_ORG',
      entity: 'Organization',
      entityId: id,
      description: `Updated organization "${result.data.name}"`,
      performedById: userId,
      metadata: {
        oldValues: {
          name: before.name,
          slug: before.slug,
          planId: before.planId,
          isActive: before.isActive,
        },
        newValues: {
          name: result.data.name,
          slug: result.data.slug,
          planId: result.data.planId,
          isActive: result.data.isActive,
        },
      },
    });
    return result;
  }

  @Post(':id/archive')
  @MinLevel(ROLE_LEVEL.admin)
  async archive(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    if (impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
    const result = await this.adminService.archiveOrg(id, userId);
    await this.approvalsService.log({
      action: 'ARCHIVE_ORG',
      entity: 'Organization',
      entityId: id,
      description: `Archived organization "${result.data.name}"`,
      performedById: userId,
      metadata: {
        name: result.data.name,
        slug: result.data.slug,
      },
    });
    return result;
  }

  @Post(':id/restore')
  @MinLevel(ROLE_LEVEL.admin)
  async restore(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    if (impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
    const result = await this.adminService.restoreOrg(id);
    await this.approvalsService.log({
      action: 'RESTORE_ORG',
      entity: 'Organization',
      entityId: id,
      description: `Restored organization "${result.data.name}"`,
      performedById: userId,
      metadata: {
        name: result.data.name,
        slug: result.data.slug,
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
    return this.remove(id, actorId, actorRole, impersonationSessionId);
  }

  @Delete(':id')
  @MinLevel(ROLE_LEVEL.master)
  async remove(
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
    const before = await this.adminService.findOneOrg(id);
    const result = await this.adminService.removeOrg(id, actorRole);
    await this.approvalsService.log({
      action: 'PERMANENT_DELETE_ORG',
      entity: 'Organization',
      entityId: id,
      description: `Permanently deleted organization "${before.name}"`,
      performedById: actorId,
      metadata: {
        name: before.name,
        slug: before.slug,
      },
    });
    return result;
  }

  @Post(':id/assign-user')
  @MinLevel(ROLE_LEVEL.admin)
  async assignUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignUserOrgDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    const result = await this.adminService.assignUserToOrg(id, dto, actorRole);
    await this.approvalsService.log({
      action: 'ASSIGN_USER_ORG',
      entity: 'UserOrganization',
      entityId: dto.userId,
      description: `Assigned user "${dto.userId}" to org`,
      performedById: userId,
      metadata: { userId: dto.userId, orgId: id, roleId: dto.roleId },
    });
    return result;
  }

  @Post(':id/remove-user/:userId')
  @MinLevel(ROLE_LEVEL.admin)
  async removeUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
    @CurrentUser('id') userId: string,
  ) {
    const result = await this.adminService.removeUserFromOrg(id, targetUserId);
    await this.approvalsService.log({
      action: 'REMOVE_USER_ORG',
      entity: 'UserOrganization',
      entityId: targetUserId,
      description: `Removed user ${targetUserId} from org ${id}`,
      performedById: userId,
      metadata: {
        userId: targetUserId,
        orgId: id,
        targetUserId,
        organizationId: id,
        oldMembership: result.oldMembership,
      },
    });
    return result;
  }

  @Patch(':id/change-role/:userId')
  @MinLevel(ROLE_LEVEL.admin)
  async changeRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
    @Body('roleId') roleId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    const result = await this.adminService.changeUserRole(
      id,
      targetUserId,
      roleId,
      actorRole,
    );
    await this.approvalsService.log({
      action: 'CHANGE_USER_ROLE',
      entity: 'UserOrganization',
      entityId: targetUserId,
      description: `Changed role for user ${targetUserId} in org ${id}`,
      performedById: userId,
      metadata: {
        userId: targetUserId,
        orgId: id,
        targetUserId,
        organizationId: id,
        newRoleId: roleId,
        oldRoleId: result.oldRoleId,
      },
    });
    return result;
  }
}
