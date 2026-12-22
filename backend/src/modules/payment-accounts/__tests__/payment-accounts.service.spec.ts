import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PaymentAccountsService } from '../payment-accounts.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';

describe('PaymentAccountsService', () => {
  let service: PaymentAccountsService;
  const mockOrgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';

  const mockPrisma = {
    organizationPaymentAccount: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    pagoMovilConfig: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const mockContext = {
    getCurrent: jest.fn(() => ({ organizationId: mockOrgId })),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentAccountsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ContextService, useValue: mockContext },
      ],
    }).compile();

    service = module.get(PaymentAccountsService);
    jest.clearAllMocks();
    mockContext.getCurrent.mockReturnValue({ organizationId: mockOrgId });
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: typeof mockPrisma) => unknown) => fn(mockPrisma),
    );
    mockPrisma.organizationPaymentAccount.findFirst.mockResolvedValue(null);
    mockPrisma.pagoMovilConfig.findUnique.mockResolvedValue(null);
    mockPrisma.organizationPaymentAccount.updateMany.mockResolvedValue({
      count: 0,
    });
  });

  it('throws Forbidden when no org context', async () => {
    mockContext.getCurrent.mockReturnValue(undefined as never);
    await expect(service.list()).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('lists accounts for the current organization', async () => {
    mockPrisma.organizationPaymentAccount.findMany.mockResolvedValue([]);
    await service.list(true);
    expect(mockPrisma.organizationPaymentAccount.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: mockOrgId, isActive: true },
      }),
    );
  });

  it('creates the first account of a type as default', async () => {
    mockPrisma.organizationPaymentAccount.count.mockResolvedValue(0);
    mockPrisma.organizationPaymentAccount.create.mockResolvedValue({
      id: 'acc-1',
      type: 'zelle',
    });

    await service.create({
      alias: 'Zelle caja',
      type: 'zelle',
      details: { email: 'caja@tienda.com', holderName: 'Tienda' },
    });

    expect(mockPrisma.organizationPaymentAccount.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: mockOrgId,
          type: 'zelle',
          currency: 'USD',
          isDefault: true,
          isActive: true,
        }),
      }),
    );
  });

  it('rejects invalid details on create', async () => {
    await expect(
      service.create({
        alias: 'PM',
        type: 'pago_movil',
        details: { bankId: '0102' },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('findOne throws when the account is missing', async () => {
    mockPrisma.organizationPaymentAccount.findFirst.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('backfills a pago_movil account from the legacy config', async () => {
    mockPrisma.organizationPaymentAccount.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    mockPrisma.pagoMovilConfig.findUnique.mockResolvedValue({
      organizationId: mockOrgId,
      bankId: '0102',
      phoneNumber: '04141234567',
      idNumber: 'V-12345678',
      isActive: true,
    });
    mockPrisma.organizationPaymentAccount.create.mockResolvedValue({
      id: 'legacy',
    });
    mockPrisma.organizationPaymentAccount.findMany.mockResolvedValue([]);

    await service.list();

    expect(mockPrisma.organizationPaymentAccount.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'pago_movil',
          isDefault: true,
          details: {
            bankId: '0102',
            phoneNumber: '04141234567',
            idNumber: 'V-12345678',
          },
        }),
      }),
    );
  });
});
