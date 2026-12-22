import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { MailService } from '../../shared/mail/mail.service';
import { AuthFactory } from './auth.factory';

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authFactory: AuthFactory,
    private readonly mail: MailService,
  ) {}

  async issueForUser(user: {
    id: string;
    email: string;
    isActive: boolean;
  }): Promise<{ emailSent: boolean }> {
    if (!user.isActive) {
      throw new BadRequestException('AUTH.USER_INACTIVE');
    }

    await this.prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    const { raw, hash, tokenId } =
      await this.authFactory.generatePasswordResetToken();
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

    await this.prisma.passwordResetToken.create({
      data: {
        tokenId,
        tokenHash: hash,
        userId: user.id,
        expiresAt,
      },
    });

    const frontendUrl = (
      process.env.FRONTEND_URL ?? 'http://localhost:3000'
    ).replace(/\/$/, '');
    const resetUrl = `${frontendUrl}/reset-password/?token=${encodeURIComponent(raw)}`;

    const emailSent = await this.mail.sendPasswordResetEmail({
      to: user.email,
      resetUrl,
      expiresAt,
    });

    return { emailSent };
  }

  async consume(token: string, newPassword: string) {
    const parsed = this.parseToken(token);
    if (!parsed) {
      throw new UnauthorizedException('AUTH.RESET_TOKEN_INVALID');
    }

    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenId: parsed.tokenId },
      include: { user: true },
    });

    if (
      !record ||
      record.usedAt ||
      record.expiresAt <= new Date() ||
      !record.user.isActive ||
      record.user.archivedAt
    ) {
      throw new UnauthorizedException('AUTH.RESET_TOKEN_INVALID');
    }

    const isValid = await this.authFactory.compareRefreshToken(
      parsed.secret,
      record.tokenHash,
    );
    if (!isValid) {
      throw new UnauthorizedException('AUTH.RESET_TOKEN_INVALID');
    }

    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (claimed.count !== 1) {
        throw new UnauthorizedException('AUTH.RESET_TOKEN_INVALID');
      }

      await tx.user.update({
        where: { id: record.userId },
        data: { password: hashedPassword, mustChangePassword: false },
      });
      await tx.refreshToken.deleteMany({ where: { userId: record.userId } });
      await tx.passwordResetToken.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: new Date() },
      });
    });

    return { data: null, message: 'AUTH.PASSWORD_RESET' };
  }

  private parseToken(
    token: string,
  ): { tokenId: string; secret: string } | null {
    const dotIndex = token.indexOf('.');
    if (dotIndex <= 0 || dotIndex === token.length - 1) return null;
    return {
      tokenId: token.substring(0, dotIndex),
      secret: token.substring(dotIndex + 1),
    };
  }
}
