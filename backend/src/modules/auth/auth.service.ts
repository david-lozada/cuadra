import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { UserRepository } from '../users/repository/user.repository';
import { AuthFactory } from './auth.factory';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { RegisterWithInviteDto } from './dto/register-with-invite.dto';
import { PasswordResetService } from './password-reset.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { SubscriptionLifecycleService } from '../subscriptions/subscription-lifecycle.service';
import { accessTokenExpiresInSeconds } from '../../core/config/jwt.config';
import { assertCanAddMember } from '../users/org-seats';
import { assertNotPlatformUser } from '../../common/auth/user-kind';

interface UserOrganizationWithRelations {
  userId: string;
  organizationId: string;
  roleId: string;
  isActive?: boolean;
  organization: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
    archivedAt: Date | null;
    plan: {
      id: string;
      name: string;
      label: string;
      features: string;
      maxUsers: number;
      maxCashRegisters: number | null;
    } | null;
    subscriptionStatus: string;
    subscriptionExpiresAt: Date | null;
    billingInterval?: string;
  };
  role: {
    id: string;
    name: string;
    slug: string;
    createdAt: Date;
    updatedAt: Date;
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly authFactory: AuthFactory,
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly subscriptionLifecycle: SubscriptionLifecycleService,
    private readonly passwordReset: PasswordResetService,
  ) {}

  async getInvitePreview(code: string) {
    const invite = await this.prisma.invite.findUnique({
      where: { code },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        role: { select: { id: true, name: true, slug: true, type: true } },
      },
    });

    if (!invite || invite.used || invite.expiresAt <= new Date()) {
      throw new NotFoundException('AUTH.INVITE_INVALID');
    }

    const existing = await this.userRepository.findByEmail(invite.email);

    return {
      data: {
        email: invite.email,
        organization: invite.organization,
        role: {
          id: invite.role.id,
          name: invite.role.name,
          slug: invite.role.slug,
        },
        expiresAt: invite.expiresAt,
        accountExists: Boolean(existing),
      },
      message: 'AUTH.INVITE_VALID',
    };
  }

  async acceptInvite(code: string, userId: string) {
    const invite = await this.prisma.invite.findUnique({
      where: { code },
      include: {
        role: true,
        organization: { include: { plan: true } },
      },
    });

    if (!invite || invite.used || invite.expiresAt <= new Date()) {
      throw new NotFoundException('AUTH.INVITE_INVALID');
    }

    if (invite.role.type !== 'org') {
      throw new BadRequestException('AUTH.INVITE_ROLE_INVALID');
    }

    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('AUTH.USER_NOT_FOUND');
    }
    if (!user.isActive || user.archivedAt) {
      throw new UnauthorizedException(
        user.archivedAt ? 'AUTH.USER_ARCHIVED' : 'AUTH.USER_INACTIVE',
      );
    }
    assertNotPlatformUser(user);

    if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
      throw new ForbiddenException('AUTH.INVITE_EMAIL_MISMATCH');
    }

    const existingMembership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: invite.organizationId,
        },
      },
    });
    if (existingMembership && existingMembership.isActive !== false) {
      throw new ConflictException('USER.ALREADY_IN_ORG');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT id FROM organizations WHERE id = ${invite.organizationId}::uuid FOR UPDATE
      `;
      await assertCanAddMember(tx, invite.organizationId);

      const claimed = await tx.invite.updateMany({
        where: { id: invite.id, used: false },
        data: { used: true },
      });
      if (claimed.count !== 1) {
        throw new ConflictException('AUTH.INVITE_ALREADY_USED');
      }

      if (existingMembership) {
        await tx.userOrganization.update({
          where: {
            userId_organizationId: {
              userId: user.id,
              organizationId: invite.organizationId,
            },
          },
          data: { roleId: invite.roleId, isActive: true },
        });
      } else {
        await tx.userOrganization.create({
          data: {
            userId: user.id,
            organizationId: invite.organizationId,
            roleId: invite.roleId,
            isActive: true,
          },
        });
      }

      await tx.user.update({
        where: { id: user.id },
        data: { currentOrganizationId: invite.organizationId },
      });
    });

    await this.assignInviteCompanies(
      user.id,
      invite.organizationId,
      invite.companyIds,
    );

    this.auditLog
      .log({
        organizationId: invite.organizationId,
        userId: user.id,
        action: 'ACCEPT_INVITE',
        entity: 'Invite',
        entityId: invite.id,
        metadata: { email: invite.email },
      })
      .catch(() => {});

    return this.selectOrg(user.id, invite.organizationId);
  }

  async registerWithInvite(dto: RegisterWithInviteDto) {
    const invite = await this.prisma.invite.findUnique({
      where: { code: dto.code },
      include: {
        role: true,
        organization: { include: { plan: true } },
      },
    });

    if (!invite || invite.used || invite.expiresAt <= new Date()) {
      throw new NotFoundException('AUTH.INVITE_INVALID');
    }

    if (invite.role.type !== 'org') {
      throw new BadRequestException('AUTH.INVITE_ROLE_INVALID');
    }

    const emailTaken = await this.userRepository.findByEmail(invite.email);
    if (emailTaken) {
      throw new ConflictException('AUTH.EMAIL_ALREADY_EXISTS');
    }

    const userNameTaken = await this.userRepository.findByUserName(
      dto.userName,
    );
    if (userNameTaken) {
      throw new ConflictException('AUTH.USERNAME_ALREADY_EXISTS');
    }

    const memberSystemRole = await this.prisma.role.findFirst({
      where: { slug: 'employee' },
    });
    if (!memberSystemRole) {
      throw new NotFoundException('ADMIN.ROLE_NOT_FOUND');
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(dto.password, salt);

    const userId = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT id FROM organizations WHERE id = ${invite.organizationId}::uuid FOR UPDATE
      `;
      await assertCanAddMember(tx, invite.organizationId);

      const claimed = await tx.invite.updateMany({
        where: { id: invite.id, used: false },
        data: { used: true },
      });
      if (claimed.count !== 1) {
        throw new ConflictException('AUTH.INVITE_ALREADY_USED');
      }

      const user = await tx.user.create({
        data: {
          email: invite.email,
          userName: dto.userName,
          firstName: dto.firstName,
          lastName: dto.lastName,
          password: hashedPassword,
          idRole: memberSystemRole.id,
          kind: 'tenant',
          isActive: true,
          currentOrganizationId: invite.organizationId,
        },
      });

      await tx.userOrganization.create({
        data: {
          userId: user.id,
          organizationId: invite.organizationId,
          roleId: invite.roleId,
        },
      });

      return user.id;
    });

    await this.assignInviteCompanies(
      userId,
      invite.organizationId,
      invite.companyIds,
    );

    this.auditLog
      .log({
        organizationId: invite.organizationId,
        userId,
        action: 'REGISTER_WITH_INVITE',
        entity: 'Invite',
        entityId: invite.id,
        metadata: { email: invite.email },
      })
      .catch(() => {});

    return this.login({ email: invite.email, password: dto.password });
  }

  async login(dto: LoginDto) {
    const user = await this.userRepository.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('AUTH.INVALID_CREDENTIALS');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      await this.auditLog
        .log({
          organizationId: '',
          userId: user.id,
          action: 'LOGIN_FAILED',
          entity: 'User',
          entityId: user.id,
          metadata: { reason: 'wrong_password', email: dto.email },
        })
        .catch(() => {});
      throw new UnauthorizedException('AUTH.INVALID_CREDENTIALS');
    }

    if (!user.isActive || user.archivedAt) {
      await this.auditLog
        .log({
          organizationId: '',
          userId: user.id,
          action: 'LOGIN_FAILED',
          entity: 'User',
          entityId: user.id,
          metadata: {
            reason: user.archivedAt ? 'archived_user' : 'inactive_user',
            email: dto.email,
          },
        })
        .catch(() => {});
      throw new UnauthorizedException(
        user.archivedAt ? 'AUTH.USER_ARCHIVED' : 'AUTH.USER_INACTIVE',
      );
    }

    const { raw, hash, tokenId } =
      await this.authFactory.generateRefreshToken();

    await this.prisma.refreshToken.create({
      data: {
        tokenId,
        tokenHash: hash,
        userId: user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    const organizations =
      user.kind === 'platform' ? [] : await this.getUserOrgs(user.id);

    this.auditLog
      .log({
        organizationId: organizations[0]?.id ?? '',
        userId: user.id,
        action: 'LOGIN_SUCCESS',
        entity: 'User',
        entityId: user.id,
      })
      .catch(() => {});
    const loginResponse = this.authFactory.createLoginResponse(user, raw);

    if (organizations.length === 0) {
      return {
        data: { ...loginResponse, organizations: [] },
        message: 'AUTH.LOGIN_SUCCESS',
      };
    }

    if (organizations.length === 1) {
      const org = organizations[0];
      await this.prisma.user.update({
        where: { id: user.id },
        data: { currentOrganizationId: org.id },
      });

      const accessToken = this.authFactory.createOrgAccessToken(
        user,
        org.id,
        org.role,
      );
      return {
        data: {
          ...loginResponse,
          accessToken,
          // System role stays on user; org membership role on organization.role
          user: loginResponse.user,
          organizations,
          organization: {
            id: org.id,
            name: org.name,
            slug: org.slug,
            plan: org.plan
              ? {
                  name: org.plan.name,
                  label: org.plan.label,
                  features: org.plan.features,
                  maxUsers: org.plan.maxUsers,
                  maxCashRegisters: org.plan.maxCashRegisters,
                }
              : null,
            subscriptionStatus: org.subscriptionStatus,
            subscriptionExpiresAt: org.subscriptionExpiresAt,
            billingInterval: org.billingInterval,
            role: org.role,
          },
        },
        message: 'AUTH.LOGIN_SUCCESS',
      };
    }

    return {
      data: { ...loginResponse, organizations },
      message: 'AUTH.LOGIN_SUCCESS',
    };
  }

  async selectOrg(userId: string, organizationId: string) {
    const actor = await this.userRepository.findById(userId);
    if (!actor) {
      throw new NotFoundException('AUTH.USER_NOT_FOUND');
    }
    if (actor.kind === 'platform') {
      throw new ForbiddenException('AUTH.PLATFORM_SELECT_ORG_FORBIDDEN');
    }

    const membership = await this.prisma.userOrganization.findUnique({
      where: {
        userId_organizationId: { userId, organizationId },
      },
      include: {
        organization: { include: { plan: true } },
        role: true,
      },
    });

    if (!membership || membership.isActive === false) {
      throw new ForbiddenException('AUTH.NOT_ORG_MEMBER');
    }

    if (
      !membership.organization.isActive ||
      membership.organization.archivedAt
    ) {
      throw new ForbiddenException('AUTH.ORG_ARCHIVED');
    }

    this.subscriptionLifecycle
      .evaluateSubscription(organizationId)
      .catch((err) => {
        this.auditLog
          .log({
            organizationId,
            userId,
            action: 'SUBSCRIPTION_EVAL_FAILED',
            entity: 'Organization',
            entityId: organizationId,
            metadata: {
              error: err instanceof Error ? err.message : String(err),
            },
          })
          .catch(() => {});
      });

    await this.prisma.user.update({
      where: { id: userId },
      data: { currentOrganizationId: organizationId },
    });

    const user = actor;

    await this.prisma.refreshToken.deleteMany({ where: { userId } });

    const { raw, hash, tokenId } =
      await this.authFactory.generateRefreshToken();
    await this.prisma.refreshToken.create({
      data: {
        tokenId,
        tokenHash: hash,
        userId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const accessToken = this.authFactory.createOrgAccessToken(
      user,
      organizationId,
      membership.role.slug,
    );

    const { password: _, ...userWithoutPassword } = user;
    return {
      data: {
        accessToken,
        refreshToken: raw,
        expiresIn: accessTokenExpiresInSeconds(),
        // Keep system role on user; org membership role lives on organization.role
        user: userWithoutPassword,
        organization: {
          id: membership.organization.id,
          name: membership.organization.name,
          slug: membership.organization.slug,
          plan: membership.organization.plan
            ? {
                name: membership.organization.plan.name,
                label: membership.organization.plan.label,
                features: membership.organization.plan.features,
                maxUsers: membership.organization.plan.maxUsers,
                maxCashRegisters: membership.organization.plan.maxCashRegisters,
              }
            : null,
          subscriptionStatus: membership.organization.subscriptionStatus,
          subscriptionExpiresAt: membership.organization.subscriptionExpiresAt,
          billingInterval: membership.organization.billingInterval,
          role: membership.role.slug,
        },
      },
      message: 'AUTH.ORG_SELECTED',
    };
  }

  async refresh(dto: RefreshDto) {
    const dotIndex = dto.refreshToken.indexOf('.');
    if (dotIndex === -1) {
      throw new UnauthorizedException('AUTH.INVALID_REFRESH_TOKEN');
    }

    const tokenId = dto.refreshToken.substring(0, dotIndex);
    const rawSecret = dto.refreshToken.substring(dotIndex + 1);

    const token = await this.prisma.refreshToken.findUnique({
      where: { tokenId, expiresAt: { gt: new Date() } },
      include: { user: { include: { role: true } } },
    });

    if (!token) {
      throw new UnauthorizedException('AUTH.INVALID_REFRESH_TOKEN');
    }

    const isValid = await this.authFactory.compareRefreshToken(
      rawSecret,
      token.tokenHash,
    );
    if (!isValid) {
      throw new UnauthorizedException('AUTH.INVALID_REFRESH_TOKEN');
    }

    const user = token.user;
    if (!user.isActive || user.archivedAt) {
      await this.prisma.refreshToken.delete({ where: { id: token.id } });
      throw new UnauthorizedException(
        user.archivedAt ? 'AUTH.USER_ARCHIVED' : 'AUTH.USER_INACTIVE',
      );
    }

    await this.prisma.refreshToken.delete({
      where: { id: token.id },
    });

    const {
      raw,
      hash,
      tokenId: newTokenId,
    } = await this.authFactory.generateRefreshToken();
    await this.prisma.refreshToken.create({
      data: {
        tokenId: newTokenId,
        tokenHash: hash,
        userId: user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const fullUser = await this.userRepository.findById(user.id);
    if (!fullUser) {
      throw new NotFoundException('AUTH.USER_NOT_FOUND');
    }

    let accessToken: string;
    if (fullUser.kind !== 'platform' && fullUser.currentOrganizationId) {
      const membership = await this.prisma.userOrganization.findUnique({
        where: {
          userId_organizationId: {
            userId: user.id,
            organizationId: fullUser.currentOrganizationId,
          },
        },
        include: { role: true },
      });
      if (membership) {
        accessToken = this.authFactory.createOrgAccessToken(
          fullUser,
          fullUser.currentOrganizationId,
          membership.role.slug,
        );
      } else {
        accessToken = this.authFactory.createAccessToken(fullUser);
      }
    } else {
      accessToken = this.authFactory.createAccessToken(fullUser);
    }

    return {
      data: {
        accessToken,
        refreshToken: raw,
        expiresIn: accessTokenExpiresInSeconds(),
      },
      message: 'AUTH.TOKEN_REFRESHED',
    };
  }

  async me(userId: string) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('AUTH.USER_NOT_FOUND');
    }

    if (!user.isActive || user.archivedAt) {
      throw new UnauthorizedException(
        user.archivedAt ? 'AUTH.USER_ARCHIVED' : 'AUTH.USER_INACTIVE',
      );
    }

    const { password: _, ...userWithoutPassword } = user;

    // Always return system role on user — org role is in JWT orgRole / organization.role
    return { data: userWithoutPassword, message: 'AUTH.USER_FOUND' };
  }

  async logout(userId: string) {
    await this.prisma.refreshToken.deleteMany({ where: { userId } });
    return { data: null, message: 'AUTH.LOGOUT_SUCCESS' };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('AUTH.USER_NOT_FOUND');
    }

    const isOldPasswordValid = await bcrypt.compare(
      dto.oldPassword,
      user.password,
    );
    if (!isOldPasswordValid) {
      throw new ForbiddenException('AUTH.INVALID_OLD_PASSWORD');
    }

    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(dto.newPassword, salt);

    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword, mustChangePassword: false },
    });

    await this.prisma.refreshToken.deleteMany({ where: { userId } });

    return { data: null, message: 'AUTH.PASSWORD_CHANGED' };
  }

  async resetPassword(dto: ResetPasswordDto) {
    return this.passwordReset.consume(dto.token, dto.newPassword);
  }

  private async assignInviteCompanies(
    userId: string,
    organizationId: string,
    companyIds?: string[],
  ) {
    const companies = await this.prisma.company.findMany({
      where: {
        organizationId,
        deletedAt: null,
        ...(companyIds && companyIds.length > 0
          ? { id: { in: companyIds } }
          : {}),
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });
    for (const [index, company] of companies.entries()) {
      await this.prisma.userCompany.upsert({
        where: {
          userId_companyId: { userId, companyId: company.id },
        },
        create: {
          userId,
          companyId: company.id,
          isDefault: index === 0,
        },
        update: {},
      });
    }
  }

  private async getUserOrgs(userId: string) {
    const userOrgs: UserOrganizationWithRelations[] =
      await this.prisma.userOrganization.findMany({
        where: { userId, isActive: true },
        include: {
          organization: { include: { plan: true } },
          role: true,
        },
      });

    return userOrgs
      .filter((uo) => uo.organization.isActive && !uo.organization.archivedAt)
      .map((uo) => ({
        id: uo.organization.id,
        name: uo.organization.name,
        slug: uo.organization.slug,
        plan: uo.organization.plan
          ? {
              name: uo.organization.plan.name,
              label: uo.organization.plan.label,
              features: uo.organization.plan.features,
              maxUsers: uo.organization.plan.maxUsers,
              maxCashRegisters: uo.organization.plan.maxCashRegisters,
            }
          : null,
        role: uo.role.slug,
        subscriptionStatus: uo.organization.subscriptionStatus,
        subscriptionExpiresAt: uo.organization.subscriptionExpiresAt,
        billingInterval: uo.organization.billingInterval,
      }));
  }
}
