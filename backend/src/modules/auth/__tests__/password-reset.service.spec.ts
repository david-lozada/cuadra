import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PasswordResetService } from '../password-reset.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { MailService } from '../../../shared/mail/mail.service';
import { AuthFactory } from '../auth.factory';

jest.mock('bcrypt');

describe('PasswordResetService', () => {
  let service: PasswordResetService;

  const mockPrisma = {
    passwordResetToken: {
      updateMany: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
    },
    user: { update: jest.fn() },
    refreshToken: { deleteMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const mockAuthFactory = {
    generatePasswordResetToken: jest.fn(),
    compareRefreshToken: jest.fn(),
  };
  const mockMail = { sendPasswordResetEmail: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PasswordResetService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuthFactory, useValue: mockAuthFactory },
        { provide: MailService, useValue: mockMail },
      ],
    }).compile();

    service = module.get(PasswordResetService);
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma),
    );
  });

  describe('issueForUser()', () => {
    const user = {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'ana@x.com',
      isActive: true,
    };

    test('genera un token de un solo uso y envia el correo', async () => {
      mockAuthFactory.generatePasswordResetToken.mockResolvedValue({
        raw: 'token-id.secret',
        hash: 'hashed-secret',
        tokenId: 'token-id',
      });
      mockPrisma.passwordResetToken.updateMany.mockResolvedValue({ count: 0 });
      mockPrisma.passwordResetToken.create.mockResolvedValue({});
      mockMail.sendPasswordResetEmail.mockResolvedValue(true);

      const result = await service.issueForUser(user);

      expect(mockPrisma.passwordResetToken.updateMany).toHaveBeenCalledWith({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: expect.any(Date) },
      });
      expect(mockPrisma.passwordResetToken.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tokenId: 'token-id',
          tokenHash: 'hashed-secret',
          userId: user.id,
        }),
      });
      expect(mockMail.sendPasswordResetEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: user.email,
          resetUrl: expect.stringContaining(
            '/reset-password/?token=token-id.secret',
          ),
        }),
      );
      expect(result.emailSent).toBe(true);
    });

    test('rechaza usuarios inactivos', async () => {
      await expect(
        service.issueForUser({ ...user, isActive: false }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockMail.sendPasswordResetEmail).not.toHaveBeenCalled();
    });
  });

  describe('consume()', () => {
    const record = {
      id: 'reset-1',
      tokenId: 'token-id',
      tokenHash: 'hashed-secret',
      userId: '22222222-2222-4222-8222-222222222222',
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: '22222222-2222-4222-8222-222222222222', isActive: true },
    };

    test('establece la nueva contraseña y consume el token', async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue(record);
      mockAuthFactory.compareRefreshToken.mockResolvedValue(true);
      (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
      (bcrypt.hash as jest.Mock).mockResolvedValue('new-hash');
      mockPrisma.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.user.update.mockResolvedValue({});
      mockPrisma.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.consume('token-id.secret', 'nuevaClave');

      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: record.userId },
        data: { password: 'new-hash', mustChangePassword: false },
      });
      expect(mockPrisma.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: record.userId },
      });
      expect(result.message).toBe('AUTH.PASSWORD_RESET');
    });

    test('rechaza un token expirado o ya usado', async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
        ...record,
        usedAt: new Date(),
      });

      await expect(
        service.consume('token-id.secret', 'nuevaClave'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });
  });
});
