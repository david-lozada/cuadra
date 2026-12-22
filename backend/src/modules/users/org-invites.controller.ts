import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { OrgInvitesService } from './org-invites.service';
import { CreateOrgInviteDto } from './dto/create-org-invite.dto';
import {
  MinOrgLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

@Controller('users/invites')
export class OrgInvitesController {
  constructor(private readonly invites: OrgInvitesService) {}

  @Post()
  @MinOrgLevel(ROLE_LEVEL.manager)
  create(
    @Body() dto: CreateOrgInviteDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    this.assertNotImpersonating(impersonationSessionId);
    return this.invites.create(dto, userId);
  }

  @Get()
  @MinOrgLevel(ROLE_LEVEL.manager)
  findAll(@Query() pagination: PaginationQueryDto) {
    return this.invites.findAll(pagination.page, pagination.limit);
  }

  @Post(':id/resend')
  @MinOrgLevel(ROLE_LEVEL.manager)
  resend(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    this.assertNotImpersonating(impersonationSessionId);
    return this.invites.resend(id);
  }

  @Delete(':id')
  @MinOrgLevel(ROLE_LEVEL.manager)
  revoke(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    this.assertNotImpersonating(impersonationSessionId);
    return this.invites.revoke(id);
  }

  private assertNotImpersonating(impersonationSessionId?: string) {
    if (impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
  }
}
