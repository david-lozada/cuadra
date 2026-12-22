import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { AdminModule } from '../admin/admin.module';
import { AdminImpersonationController } from './admin-impersonation.controller';
import { SupportAccessController } from './support-access.controller';
import { SupportAccessService } from './support-access.service';

@Module({
  imports: [PrismaModule, AdminModule],
  controllers: [SupportAccessController, AdminImpersonationController],
  providers: [SupportAccessService],
  exports: [SupportAccessService],
})
export class SupportAccessModule {}
