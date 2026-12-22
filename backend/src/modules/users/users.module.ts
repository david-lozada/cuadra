import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { UserRepository } from './repository/user.repository';
import { UserFactory } from './user.factory';
import { AdminModule } from '../admin/admin.module';
import { OrgInvitesController } from './org-invites.controller';
import { OrgInvitesService } from './org-invites.service';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { CompaniesModule } from '../companies/companies.module';

@Module({
  imports: [AdminModule, AuditLogModule, CompaniesModule],
  controllers: [OrgInvitesController, UsersController],
  providers: [UsersService, UserRepository, UserFactory, OrgInvitesService],
  exports: [UsersService, UserRepository],
})
export class UsersModule {}
