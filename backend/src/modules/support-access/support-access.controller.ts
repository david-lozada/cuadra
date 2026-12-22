import { Body, Controller, Get, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GrantSupportAccessDto } from './dto/grant-support-access.dto';
import { SupportAccessService } from './support-access.service';

@Controller('support-access')
export class SupportAccessController {
  constructor(private readonly supportAccess: SupportAccessService) {}

  @Get()
  getStatus(@CurrentUser() user: Record<string, unknown>) {
    return this.supportAccess.getStatus(user as never);
  }

  @Post('grant')
  grant(
    @CurrentUser() user: Record<string, unknown>,
    @Body() dto: GrantSupportAccessDto,
  ) {
    return this.supportAccess.grant(user as never, dto);
  }

  @Post('revoke')
  revoke(@CurrentUser() user: Record<string, unknown>) {
    return this.supportAccess.revoke(user as never);
  }
}
