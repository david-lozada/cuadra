import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminOrgsController } from './admin-orgs.controller';
import { AdminUsersController } from './admin-users.controller';
import { AdminStaffController } from './admin-staff.controller';
import { AdminPlansController } from './admin-plans.controller';
import { AdminDiscountCodesController } from './admin-discount-codes.controller';
import { AdminInvitesController } from './admin-invites.controller';
import { AdminApprovalsController } from './admin-approvals.controller';
import { AdminRolesController } from './admin-roles.controller';
import { AdminApprovalsService } from './admin-approvals.service';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { SubscriptionsModule } from '../subscriptions/subscription-payments.module';
import { AuthFactory } from '../auth/auth.factory';
import { PasswordResetService } from '../auth/password-reset.service';

@Module({
  imports: [PrismaModule, SubscriptionsModule],
  controllers: [
    AdminOrgsController,
    AdminUsersController,
    AdminStaffController,
    AdminPlansController,
    AdminDiscountCodesController,
    AdminInvitesController,
    AdminApprovalsController,
    AdminRolesController,
  ],
  providers: [
    AdminService,
    AdminApprovalsService,
    PasswordResetService,
    AuthFactory,
  ],
  exports: [AdminService, AdminApprovalsService],
})
export class AdminModule {}
