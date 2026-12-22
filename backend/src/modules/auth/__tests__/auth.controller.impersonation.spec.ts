import { ForbiddenException } from '@nestjs/common';
import { AuthController } from '../auth.controller';

describe('AuthController impersonation mutation blocks', () => {
  const authService = {
    changePassword: jest.fn(),
    logout: jest.fn(),
  };
  const controller = new AuthController(authService as never);

  it('blocks password change during impersonation', async () => {
    await expect(
      controller.changePassword('customer-1', 'session-1', {
        oldPassword: 'old',
        newPassword: 'new-password',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(authService.changePassword).not.toHaveBeenCalled();
  });

  it('allows password change outside impersonation', async () => {
    authService.changePassword.mockResolvedValue({ data: null });
    await controller.changePassword('customer-1', undefined, {
      oldPassword: 'old',
      newPassword: 'new-password',
    });
    expect(authService.changePassword).toHaveBeenCalled();
  });
});
