import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';
import { UserEntity } from '../users/entities/user.entity';
import { accessTokenExpiresInSeconds } from '../../core/config/jwt.config';

@Injectable()
export class AuthFactory {
  constructor(private readonly jwtService: JwtService) {}

  createAccessToken(user: UserEntity): string {
    const kind = user.kind === 'platform' ? 'platform' : 'tenant';
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role?.slug,
      kind,
      type: 'access',
    };
    return this.jwtService.sign(payload, {
      expiresIn: accessTokenExpiresInSeconds(),
    });
  }

  createOrgAccessToken(
    user: UserEntity,
    orgId: string,
    orgRole: string,
  ): string {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role?.slug,
      kind: 'tenant' as const,
      orgId,
      orgRole,
      type: 'access',
    };
    return this.jwtService.sign(payload, {
      expiresIn: accessTokenExpiresInSeconds(),
    });
  }

  async generateRefreshToken(): Promise<{
    raw: string;
    hash: string;
    tokenId: string;
  }> {
    return this.generateOpaqueToken();
  }

  /** Same opaque `tokenId.secret` + bcrypt hash used by refresh tokens. */
  async generatePasswordResetToken(): Promise<{
    raw: string;
    hash: string;
    tokenId: string;
  }> {
    return this.generateOpaqueToken();
  }

  private async generateOpaqueToken(): Promise<{
    raw: string;
    hash: string;
    tokenId: string;
  }> {
    const tokenId = crypto.randomUUID();
    const raw = crypto.randomBytes(32).toString('hex');
    const hash = await bcrypt.hash(raw, 10);
    return { raw: `${tokenId}.${raw}`, hash, tokenId };
  }

  async hashRefreshToken(raw: string): Promise<string> {
    return bcrypt.hash(raw, 10);
  }

  async compareRefreshToken(raw: string, hash: string): Promise<boolean> {
    return bcrypt.compare(raw, hash);
  }

  createLoginResponse(
    user: UserEntity,
    refreshToken: string,
  ): {
    user: {
      id: string;
      firstName: string;
      lastName: string;
      userName: string;
      email: string;
      role: { id: string; name: string; slug: string } | undefined;
      kind?: string;
      isActive: boolean;
      mustChangePassword: boolean;
    };
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  } {
    const accessToken = this.createAccessToken(user);
    return {
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        userName: user.userName,
        email: user.email,
        role: user.role,
        kind: user.kind,
        isActive: user.isActive,
        mustChangePassword: user.mustChangePassword,
      },
      accessToken,
      refreshToken,
      expiresIn: accessTokenExpiresInSeconds(),
    };
  }
}
