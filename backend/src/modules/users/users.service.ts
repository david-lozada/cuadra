import {
  Injectable,
  ConflictException,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../tenant/context.service';
import { UserRepository } from './repository/user.repository';
import { UserFactory } from './user.factory';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserEntity } from './entities/user.entity';
import { assertCanAssignRole } from '../../common/auth/role-hierarchy';
import {
  TENANT_SYSTEM_ROLE_SLUG,
  assertNotPlatformUser,
  assertTenantOrgRole,
} from '../../common/auth/user-kind';
import { assertCanAddMember } from './org-seats';

type SafeUser = Omit<UserEntity, 'password'>;

function stripPassword(user: UserEntity | SafeUser): SafeUser {
  if ('password' in user) {
    const { password: _, ...safe } = user;
    return safe;
  }
  return user;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly userFactory: UserFactory,
    private readonly prisma: PrismaService,
    private readonly context: ContextService,
  ) {}

  private getCurrentOrgId(): string {
    const ctx = this.context.getCurrent();
    if (!ctx?.organizationId) {
      throw new ForbiddenException();
    }
    return ctx.organizationId;
  }

  private getActorRoleSlug(): string {
    const ctx = this.context.getCurrent();
    if (!ctx?.orgRole) {
      throw new ForbiddenException();
    }
    return ctx.orgRole;
  }

  async create(
    dto: CreateUserDto,
  ): Promise<{ data: SafeUser; message: string }> {
    const organizationId = this.getCurrentOrgId();
    const actorSlug = this.getActorRoleSlug();

    const targetRole = await this.prisma.role.findUnique({
      where: { id: dto.idRole },
    });
    if (!targetRole) {
      throw new NotFoundException('USER.ROLE_NOT_FOUND');
    }
    assertTenantOrgRole(targetRole);
    assertCanAssignRole(actorSlug, targetRole.slug);

    const existing = await this.findIdentityMatch(dto.userName, dto.email);
    if (existing) {
      return this.restoreOrgUser(existing, dto, organizationId);
    }

    const willBeActive = dto.isActive ?? true;
    if (willBeActive) {
      await assertCanAddMember(this.prisma, organizationId, {
        includePendingInvites: true,
      });
    }

    const memberSystemRole = await this.requireTenantSystemRole();
    const userData = await this.userFactory.createFromDto(dto);
    const user = await this.userRepository.create({
      ...userData,
      idRole: memberSystemRole.id,
      kind: 'tenant',
      isActive: willBeActive,
    });

    await this.prisma.userOrganization.create({
      data: {
        userId: user.id,
        organizationId,
        roleId: dto.idRole,
      },
    });

    return {
      data: {
        ...stripPassword(user),
        idRole: targetRole.id,
        role: {
          id: targetRole.id,
          name: targetRole.name,
          slug: targetRole.slug,
        },
      },
      message: 'USER.CREATED',
    };
  }

  private async requireTenantSystemRole() {
    const memberSystemRole = await this.prisma.role.findFirst({
      where: { slug: TENANT_SYSTEM_ROLE_SLUG },
    });
    if (!memberSystemRole) {
      throw new NotFoundException('USER.ROLE_NOT_FOUND');
    }
    return memberSystemRole;
  }

  private async findIdentityMatch(userName: string, email: string) {
    const byName = await this.userRepository.findByUserName(userName);
    const byEmail = await this.userRepository.findByEmail(email);
    if (byName && byEmail && byName.id !== byEmail.id) {
      throw new ConflictException('USER.IDENTITY_CONFLICT');
    }
    return byName ?? byEmail;
  }

  private async restoreOrgUser(
    existing: UserEntity,
    dto: CreateUserDto,
    organizationId: string,
  ): Promise<{ data: SafeUser; message: string }> {
    assertNotPlatformUser(existing);

    const membership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: { userId: existing.id, organizationId },
      },
    });

    if (membership && existing.isActive) {
      throw new ConflictException('USER.ALREADY_IN_ORG');
    }

    if (!membership) {
      throw new ConflictException('USER.ACCOUNT_EXISTS_USE_INVITE');
    }

    const willBeActive = dto.isActive ?? true;
    if (willBeActive && !existing.isActive) {
      await assertCanAddMember(this.prisma, organizationId, {
        includePendingInvites: true,
      });
    }

    if (!existing.isActive && willBeActive) {
      await this.prisma.user.update({
        where: { id: existing.id },
        data: {
          isActive: true,
          deletedAt: null,
          currentOrganizationId:
            existing.currentOrganizationId ?? organizationId,
        },
      });
    }

    await this.prisma.userOrganization.update({
      where: {
        userId_organizationId: { userId: existing.id, organizationId },
      },
      data: { roleId: dto.idRole },
    });

    const restored = await this.findById(existing.id);
    return { data: restored, message: 'USER.CREATED' };
  }

  async findAll(page = 1, limit = 20) {
    const organizationId = this.getCurrentOrgId();
    const skip = (page - 1) * limit;
    const where = { organizationId, user: { kind: 'tenant' as const } };

    const [memberships, total] = await Promise.all([
      this.prisma.userOrganization.findMany({
        where,
        skip,
        take: limit,
        orderBy: { user: { updatedAt: 'desc' } },
        include: {
          user: { include: { role: true } },
          role: true,
        },
      }),
      this.prisma.userOrganization.count({ where }),
    ]);

    const data = memberships.map(
      (m: {
        user: UserEntity;
        roleId: string;
        role: { id: string; name: string; slug: string };
      }) => ({
        ...stripPassword(m.user),
        idRole: m.roleId,
        role: {
          id: m.role.id,
          name: m.role.name,
          slug: m.role.slug,
        },
      }),
    );
    return { data, total, page, limit };
  }

  async findById(id: string): Promise<SafeUser> {
    const organizationId = this.getCurrentOrgId();

    const membership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: { userId: id, organizationId },
      },
      include: {
        user: { include: { role: true } },
        role: true,
      },
    });

    if (!membership) {
      throw new NotFoundException('USER.NOT_FOUND');
    }

    return {
      ...stripPassword(membership.user),
      idRole: membership.roleId,
      role: {
        id: membership.role.id,
        name: membership.role.name,
        slug: membership.role.slug,
      },
    };
  }

  async update(
    id: string,
    dto: UpdateUserDto,
    actorId: string,
  ): Promise<{ data: SafeUser; message: string }> {
    const organizationId = this.getCurrentOrgId();
    const actorSlug = this.getActorRoleSlug();

    const membership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: { userId: id, organizationId },
      },
      include: { role: true, user: { select: { isActive: true } } },
    });
    if (!membership) {
      throw new NotFoundException('USER.NOT_FOUND');
    }

    assertCanAssignRole(actorSlug, membership.role.slug);

    let nextRoleSlug = membership.role.slug;
    if (dto.idRole !== undefined) {
      const targetRole = await this.prisma.role.findUnique({
        where: { id: dto.idRole },
      });
      if (!targetRole) {
        throw new NotFoundException('USER.ROLE_NOT_FOUND');
      }
      assertTenantOrgRole(targetRole);
      assertCanAssignRole(actorSlug, targetRole.slug);
      nextRoleSlug = targetRole.slug;
    }

    const demoting =
      dto.idRole !== undefined &&
      membership.role.slug === 'executive' &&
      nextRoleSlug !== 'executive';
    const deactivating = dto.isActive === false && membership.user.isActive;
    const reactivating = dto.isActive === true && !membership.user.isActive;

    if (actorId === id && (demoting || deactivating)) {
      throw new ForbiddenException('USER.SELF_LOCKOUT');
    }

    if (
      membership.role.slug === 'executive' &&
      membership.user.isActive &&
      (demoting || deactivating)
    ) {
      await this.assertNotLastActiveExecutive(organizationId);
    }

    if (reactivating) {
      await assertCanAddMember(this.prisma, organizationId, {
        includePendingInvites: true,
      });
    }

    if (dto.idRole !== undefined) {
      await this.prisma.userOrganization.update({
        where: {
          userId_organizationId: { userId: id, organizationId },
        },
        data: { roleId: dto.idRole },
      });
    }

    let hashedPassword: string | undefined;
    if (dto.password) {
      if (dto.password.length < 5 || dto.password.length > 25) {
        throw new BadRequestException('USER.PASSWORD_INVALID');
      }
      const salt = await bcrypt.genSalt(12);
      hashedPassword = await bcrypt.hash(dto.password, salt);
    }

    // Org-level edits must never overwrite User.idRole (platform/system role).
    await this.userRepository.update(id, {
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email,
      isActive: dto.isActive,
      password: hashedPassword,
    });
    const updated = await this.findById(id);
    return { data: updated, message: 'USER.UPDATED' };
  }

  async delete(
    id: string,
    actorId: string,
  ): Promise<{ data: SafeUser; message: string }> {
    const organizationId = this.getCurrentOrgId();
    const actorSlug = this.getActorRoleSlug();

    if (actorId === id) {
      throw new ForbiddenException('USER.SELF_LOCKOUT');
    }

    const membership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: { userId: id, organizationId },
      },
      include: { role: true, user: true },
    });
    if (!membership) {
      throw new NotFoundException('USER.NOT_FOUND');
    }

    assertCanAssignRole(actorSlug, membership.role.slug);

    if (membership.role.slug === 'executive' && membership.user.isActive) {
      await this.assertNotLastActiveExecutive(organizationId);
    }

    const user = await this.findById(id);

    await this.prisma.userOrganization.delete({
      where: {
        userId_organizationId: { userId: id, organizationId },
      },
    });

    if (user.currentOrganizationId === organizationId) {
      await this.prisma.user.update({
        where: { id },
        data: { currentOrganizationId: null },
      });
    }

    return { data: stripPassword(user), message: 'USER.DELETED' };
  }

  private async assertNotLastActiveExecutive(
    organizationId: string,
  ): Promise<void> {
    const activeExecutives = await this.prisma.userOrganization.count({
      where: {
        organizationId,
        role: { slug: 'executive' },
        user: { isActive: true, kind: 'tenant' },
      },
    });
    if (activeExecutives <= 1) {
      throw new ForbiddenException('USER.LAST_EXECUTIVE');
    }
  }
}
