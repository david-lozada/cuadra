import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  HttpCode,
  ForbiddenException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { LOGIN_THROTTLE_TTL_MS, loginThrottleLimit } from './login-throttle';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { RegisterWithInviteDto } from './dto/register-with-invite.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({
    default: {
      limit: loginThrottleLimit(),
      ttl: LOGIN_THROTTLE_TTL_MS,
    },
  })
  @Post('login')
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === 'test' ? 100 : 10,
      ttl: 60000,
    },
  })
  @Get('invites/:code')
  async getInvite(@Param('code') code: string) {
    return this.authService.getInvitePreview(code);
  }

  @Public()
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === 'test' ? 100 : 3,
      ttl: 3600000,
    },
  })
  @Post('register')
  async register(@Body() dto: RegisterWithInviteDto) {
    return this.authService.registerWithInvite(dto);
  }

  @Post('invites/:code/accept')
  @HttpCode(200)
  async acceptInvite(
    @Param('code') code: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    if (impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
    return this.authService.acceptInvite(code, userId);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('refresh')
  async refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto);
  }

  @Get('me')
  async me(@CurrentUser('id') userId: string) {
    return this.authService.me(userId);
  }

  @Post('logout')
  async logout(
    @CurrentUser('id') userId: string,
    @CurrentUser('impersonationSessionId') impersonationSessionId?: string,
  ) {
    if (impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
    return this.authService.logout(userId);
  }

  @Public()
  @Throttle({
    default: {
      limit: process.env.NODE_ENV === 'test' ? 100 : 3,
      ttl: 3600000,
    },
  })
  @Post('reset-password')
  @HttpCode(200)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Post('change-password')
  @Throttle({ default: { limit: 3, ttl: 3600000 } })
  async changePassword(
    @CurrentUser('id') userId: string,
    @CurrentUser('impersonationSessionId')
    impersonationSessionId: string | undefined,
    @Body() dto: ChangePasswordDto,
  ) {
    if (impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
    return this.authService.changePassword(userId, dto);
  }

  @Post('select-org')
  @HttpCode(200)
  async selectOrg(
    @CurrentUser('id') userId: string,
    @CurrentUser('impersonationSessionId')
    impersonationSessionId: string | undefined,
    @Body('organizationId') organizationId: string,
  ) {
    if (impersonationSessionId) {
      throw new ForbiddenException(
        'SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED',
      );
    }
    return this.authService.selectOrg(userId, organizationId);
  }
}
