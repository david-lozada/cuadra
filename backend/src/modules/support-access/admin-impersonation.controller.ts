import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  MinLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { CreateSupportAccessRequestDto } from './dto/create-support-access-request.dto';
import { StartImpersonationDto } from './dto/start-impersonation.dto';
import { SupportAccessService } from './support-access.service';

@Controller('admin/impersonation')
export class AdminImpersonationController {
  constructor(private readonly supportAccess: SupportAccessService) {}

  @Get('grants')
  @MinLevel(ROLE_LEVEL.support)
  listGrants() {
    return this.supportAccess.listActiveGrants();
  }

  @Post('requests')
  @MinLevel(ROLE_LEVEL.support)
  createRequest(
    @CurrentUser() user: Record<string, unknown>,
    @Body() dto: CreateSupportAccessRequestDto,
  ) {
    return this.supportAccess.createRequest(user as never, dto);
  }

  @Get('requests')
  @MinLevel(ROLE_LEVEL.support)
  listRequests() {
    return this.supportAccess.listRequests();
  }

  @Post('requests/:id/cancel')
  @MinLevel(ROLE_LEVEL.support)
  cancelRequest(
    @CurrentUser() user: Record<string, unknown>,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.supportAccess.cancelRequest(user as never, id);
  }

  @Post('start')
  @MinLevel(ROLE_LEVEL.support)
  start(
    @CurrentUser() user: Record<string, unknown>,
    @Body() dto: StartImpersonationDto,
  ) {
    return this.supportAccess.start(user as never, dto);
  }

  @Post('stop')
  stop(@CurrentUser() user: Record<string, unknown>) {
    return this.supportAccess.stop(user as never);
  }
}
