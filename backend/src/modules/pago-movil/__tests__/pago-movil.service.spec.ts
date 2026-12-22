import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { PagoMovilService } from '../pago-movil.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { PaymentAccountsService } from '../../payment-accounts/payment-accounts.service';

describe('PagoMovilService backward compatibility', () => {
  let service: PagoMovilService;
  const mockOrgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';

  const mockPrisma = {
    pagoMovilConfig: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    pagoMovilTransaction: {
      create: jest.fn(),
    },
  };

  const mockAccounts = {
    getLegacyPagoMovilConfig: jest.fn(),
    upsertFromLegacyPagoMovil: jest.fn(),
    deactivateLegacyPagoMovil: jest.fn(),
    hasActivePagoMovil: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PagoMovilService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: ContextService,
          useValue: { getCurrent: () => ({ organizationId: mockOrgId }) },
        },
        { provide: PaymentAccountsService, useValue: mockAccounts },
      ],
    }).compile();

    service = module.get(PagoMovilService);
    jest.clearAllMocks();
  });

  it('returns the legacy config row when it exists', async () => {
    const config = { id: 'cfg-1', phoneNumber: '04141234567' };
    mockPrisma.pagoMovilConfig.findUnique.mockResolvedValue(config);
    await expect(service.getConfig()).resolves.toEqual(config);
    expect(mockAccounts.getLegacyPagoMovilConfig).not.toHaveBeenCalled();
  });

  it('surfaces a migrated pago_movil account when legacy config is missing', async () => {
    mockPrisma.pagoMovilConfig.findUnique.mockResolvedValue(null);
    mockAccounts.getLegacyPagoMovilConfig.mockResolvedValue({
      phoneNumber: '04141234567',
      bankId: '0102',
    });
    await expect(service.getConfig()).resolves.toEqual({
      phoneNumber: '04141234567',
      bankId: '0102',
    });
  });

  it('dual-writes a new config into payment accounts', async () => {
    mockPrisma.pagoMovilConfig.findUnique.mockResolvedValue(null);
    mockPrisma.pagoMovilConfig.create.mockResolvedValue({ id: 'cfg-1' });

    await service.createConfig({
      phoneNumber: '04141234567',
      bankId: '0102',
      idNumber: 'V-12345678',
      exchangeRate: 36,
    });

    expect(mockAccounts.upsertFromLegacyPagoMovil).toHaveBeenCalledWith({
      phoneNumber: '04141234567',
      bankId: '0102',
      idNumber: 'V-12345678',
      isActive: true,
    });
  });

  it('allows transactions when a migrated pago_movil account is active', async () => {
    mockPrisma.pagoMovilConfig.findUnique.mockResolvedValue(null);
    mockAccounts.hasActivePagoMovil.mockResolvedValue(true);
    mockPrisma.pagoMovilTransaction.create.mockResolvedValue({ id: 'tx-1' });

    await expect(
      service.createTransaction(
        {
          amountVes: 100,
          amountUsd: 2,
          bankId: '0102',
          phoneNumber: '04141234567',
          reference: 'REF',
        },
        'user-1',
      ),
    ).resolves.toEqual({ id: 'tx-1' });
  });

  it('rejects transactions when neither config nor account is active', async () => {
    mockPrisma.pagoMovilConfig.findUnique.mockResolvedValue({
      isActive: false,
    });
    mockAccounts.hasActivePagoMovil.mockResolvedValue(false);

    await expect(
      service.createTransaction(
        {
          amountVes: 100,
          amountUsd: 2,
          bankId: '0102',
          phoneNumber: '04141234567',
          reference: 'REF',
        },
        'user-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
