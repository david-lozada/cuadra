import {
  Controller,
  Get,
  Head,
  HttpCode,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { Public } from '../../common/decorators/public.decorator';

@Controller('health')
@Public()
@SkipThrottle()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('live')
  live() {
    return {
      data: {
        status: 'ok',
        timestamp: new Date().toISOString(),
      },
      message: null,
    };
  }

  @Head('live')
  @HttpCode(HttpStatus.OK)
  headLive() {
    return;
  }

  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        data: {
          status: 'ok',
          database: 'connected',
          timestamp: new Date().toISOString(),
        },
        message: null,
      };
    } catch {
      throw new ServiceUnavailableException({
        data: {
          status: 'error',
          database: 'disconnected',
          timestamp: new Date().toISOString(),
        },
        message: 'HEALTH.DB_ERROR',
      });
    }
  }

  @Head()
  @HttpCode(HttpStatus.OK)
  async head() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException();
    }
  }
}
