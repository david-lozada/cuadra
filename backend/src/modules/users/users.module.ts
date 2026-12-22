import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { UserRepository } from './repository/user.repository';
import { UserFactory } from './user.factory';
import { AdminModule } from '../admin/admin.module';
import { OrgInvitesController } from './org-invites.controller';
import { OrgInvitesService } from './org-invites.service';

@Module({
  imports: [AdminModule],
  controllers: [OrgInvitesController, UsersController],
  providers: [UsersService, UserRepository, UserFactory, OrgInvitesService],
  exports: [UsersService, UserRepository],
})
export class UsersModule {}
