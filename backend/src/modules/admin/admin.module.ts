import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminOrgsController } from './admin-orgs.controller';
import { AdminUsersController } from './admin-users.controller';
import { AdminStaffController } from './admin-staff.controller';
import { AdminPlansController } from './admin-plans.controller';
import { AdminInvitesController } from './admin-invites.controller';
import { AdminApprovalsController } from './admin-approvals.controller';
import { AdminRolesController } from './admin-roles.controller';
import { AdminApprovalsService } from './admin-approvals.service';
import { PrismaModule } from '../../shared/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    AdminOrgsController,
    AdminUsersController,
    AdminStaffController,
    AdminPlansController,
    AdminInvitesController,
    AdminApprovalsController,
    AdminRolesController,
  ],
  providers: [AdminService, AdminApprovalsService],
  exports: [AdminService],
})
export class AdminModule {}
