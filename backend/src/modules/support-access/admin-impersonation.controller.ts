import { Body, Controller, Get, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  MinLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { StartImpersonationDto } from './dto/start-impersonation.dto';
import { SupportAccessService } from './support-access.service';

@Controller('admin/impersonation')
export class AdminImpersonationController {
  constructor(private readonly supportAccess: SupportAccessService) {}

  @Get('grants')
  @MinLevel(ROLE_LEVEL.admin)
  listGrants() {
    return this.supportAccess.listActiveGrants();
  }

  @Post('start')
  @MinLevel(ROLE_LEVEL.admin)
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
