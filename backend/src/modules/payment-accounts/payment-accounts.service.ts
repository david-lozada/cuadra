import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { ContextService } from '../tenant/context.service';
import { CreatePaymentAccountDto } from './dto/create-payment-account.dto';
import { UpdatePaymentAccountDto } from './dto/update-payment-account.dto';
import {
  isPaymentAccountType,
  normalizePaymentAccountDetails,
  resolveCurrency,
  type PaymentAccountType,
} from './payment-account-details';

type AccountRow = {
  id: string;
  organizationId: string;
  alias: string;
  type: string;
  currency: string;
  details: Prisma.JsonValue;
  isActive: boolean;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class PaymentAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: ContextService,
  ) {}

  private getOrgId(): string {
    const ctx = this.context.getCurrent();
    if (!ctx?.organizationId) throw new ForbiddenException();
    return ctx.organizationId;
  }

  async list(activeOnly = false) {
    const organizationId = this.getOrgId();
    await this.ensureLegacyPagoMovilAccount(organizationId);
    return this.prisma.organizationPaymentAccount.findMany({
      where: {
        organizationId,
        ...(activeOnly ? { isActive: true } : {}),
      },
      orderBy: [{ type: 'asc' }, { isDefault: 'desc' }, { alias: 'asc' }],
    });
  }

  async findOne(id: string) {
    const organizationId = this.getOrgId();
    const account = await this.prisma.organizationPaymentAccount.findFirst({
      where: { id, organizationId },
    });
    if (!account) throw new NotFoundException('PAYMENT_ACCOUNT.NOT_FOUND');
    return account;
  }

  async create(dto: CreatePaymentAccountDto) {
    const organizationId = this.getOrgId();
    if (!isPaymentAccountType(dto.type)) {
      throw new BadRequestException('PAYMENT_ACCOUNT.INVALID_TYPE');
    }
    const details = normalizePaymentAccountDetails(dto.type, dto.details);
    const currency = resolveCurrency(dto.type, dto.currency);
    const existingCount = await this.prisma.organizationPaymentAccount.count({
      where: { organizationId, type: dto.type },
    });
    const isDefault = dto.isDefault ?? existingCount === 0;
    const isActive = dto.isActive ?? true;

    const created = await this.prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.organizationPaymentAccount.updateMany({
          where: { organizationId, type: dto.type, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.organizationPaymentAccount.create({
        data: {
          organizationId,
          alias: dto.alias.trim(),
          type: dto.type,
          currency,
          details,
          isActive,
          isDefault,
        },
      });
    });

    await this.syncLegacyPagoMovil(organizationId);
    return created;
  }

  async update(id: string, dto: UpdatePaymentAccountDto) {
    const organizationId = this.getOrgId();
    const current = await this.findOne(id);
    if (!isPaymentAccountType(current.type)) {
      throw new BadRequestException('PAYMENT_ACCOUNT.INVALID_TYPE');
    }
    const type = current.type;
    const details =
      dto.details !== undefined
        ? normalizePaymentAccountDetails(type, dto.details)
        : undefined;
    const currency =
      dto.currency !== undefined
        ? resolveCurrency(type, dto.currency)
        : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault === true) {
        await tx.organizationPaymentAccount.updateMany({
          where: {
            organizationId,
            type,
            isDefault: true,
            id: { not: id },
          },
          data: { isDefault: false },
        });
      }
      return tx.organizationPaymentAccount.update({
        where: { id },
        data: {
          ...(dto.alias !== undefined && { alias: dto.alias.trim() }),
          ...(currency !== undefined && { currency }),
          ...(details !== undefined && { details }),
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
          ...(dto.isDefault !== undefined && { isDefault: dto.isDefault }),
        },
      });
    });

    await this.ensureDefaultForType(organizationId, type);
    await this.syncLegacyPagoMovil(organizationId);
    return updated;
  }

  async setActive(id: string, isActive: boolean) {
    return this.update(id, { isActive });
  }

  async setDefault(id: string) {
    const account = await this.findOne(id);
    if (!account.isActive) {
      throw new BadRequestException('PAYMENT_ACCOUNT.INACTIVE_DEFAULT');
    }
    return this.update(id, { isDefault: true });
  }

  async remove(id: string) {
    const organizationId = this.getOrgId();
    const account = await this.findOne(id);
    await this.prisma.organizationPaymentAccount.delete({ where: { id } });
    if (isPaymentAccountType(account.type)) {
      await this.ensureDefaultForType(organizationId, account.type);
    }
    await this.syncLegacyPagoMovil(organizationId);
    return { data: null };
  }

  async upsertFromLegacyPagoMovil(input: {
    phoneNumber: string;
    bankId: string;
    idNumber: string;
    isActive: boolean;
  }) {
    const organizationId = this.getOrgId();
    const details = {
      bankId: input.bankId,
      phoneNumber: input.phoneNumber,
      idNumber: input.idNumber,
    };
    const existing = await this.prisma.organizationPaymentAccount.findFirst({
      where: { organizationId, type: 'pago_movil', isDefault: true },
    });

    if (existing) {
      await this.prisma.organizationPaymentAccount.update({
        where: { id: existing.id },
        data: {
          details,
          isActive: input.isActive,
          alias: existing.alias || 'Pago Móvil',
        },
      });
      return;
    }

    await this.prisma.organizationPaymentAccount.create({
      data: {
        organizationId,
        alias: 'Pago Móvil',
        type: 'pago_movil',
        currency: 'VES',
        details,
        isActive: input.isActive,
        isDefault: true,
      },
    });
  }

  async deactivateLegacyPagoMovil() {
    const organizationId = this.getOrgId();
    const existing = await this.prisma.organizationPaymentAccount.findFirst({
      where: { organizationId, type: 'pago_movil', isDefault: true },
    });
    if (existing) {
      await this.prisma.organizationPaymentAccount.update({
        where: { id: existing.id },
        data: { isActive: false },
      });
    }
  }

  async getLegacyPagoMovilConfig() {
    const organizationId = this.getOrgId();
    await this.ensureLegacyPagoMovilAccount(organizationId);
    const account = await this.prisma.organizationPaymentAccount.findFirst({
      where: { organizationId, type: 'pago_movil', isDefault: true },
    });
    if (!account) return null;
    return this.toLegacyConfig(account);
  }

  async hasActivePagoMovil(): Promise<boolean> {
    const organizationId = this.getOrgId();
    await this.ensureLegacyPagoMovilAccount(organizationId);
    const account = await this.prisma.organizationPaymentAccount.findFirst({
      where: { organizationId, type: 'pago_movil', isActive: true },
    });
    return Boolean(account);
  }

  private async ensureLegacyPagoMovilAccount(organizationId: string) {
    const existing = await this.prisma.organizationPaymentAccount.findFirst({
      where: { organizationId, type: 'pago_movil' },
    });
    if (existing) return;

    const config = await this.prisma.pagoMovilConfig.findUnique({
      where: { organizationId },
    });
    if (!config) return;

    await this.prisma.organizationPaymentAccount.create({
      data: {
        organizationId,
        alias: 'Pago Móvil',
        type: 'pago_movil',
        currency: 'VES',
        details: {
          bankId: config.bankId,
          phoneNumber: config.phoneNumber,
          idNumber: config.idNumber,
        },
        isActive: config.isActive,
        isDefault: true,
      },
    });
  }

  private async ensureDefaultForType(
    organizationId: string,
    type: PaymentAccountType,
  ) {
    const currentDefault =
      await this.prisma.organizationPaymentAccount.findFirst({
        where: { organizationId, type, isDefault: true, isActive: true },
      });
    if (currentDefault) return;

    const fallback = await this.prisma.organizationPaymentAccount.findFirst({
      where: { organizationId, type, isActive: true },
      orderBy: { createdAt: 'asc' },
    });
    if (!fallback) {
      await this.prisma.organizationPaymentAccount.updateMany({
        where: { organizationId, type, isDefault: true },
        data: { isDefault: false },
      });
      return;
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.organizationPaymentAccount.updateMany({
        where: { organizationId, type, isDefault: true },
        data: { isDefault: false },
      });
      await tx.organizationPaymentAccount.update({
        where: { id: fallback.id },
        data: { isDefault: true },
      });
    });
  }

  private async syncLegacyPagoMovil(organizationId: string) {
    const account = await this.prisma.organizationPaymentAccount.findFirst({
      where: { organizationId, type: 'pago_movil', isDefault: true },
    });
    const existing = await this.prisma.pagoMovilConfig.findUnique({
      where: { organizationId },
    });

    if (!account) {
      if (existing) {
        await this.prisma.pagoMovilConfig.update({
          where: { organizationId },
          data: { isActive: false },
        });
      }
      return;
    }

    const details = this.asDetails(account.details);
    const payload = {
      phoneNumber: details.phoneNumber ?? existing?.phoneNumber ?? '',
      bankId: details.bankId ?? existing?.bankId ?? '',
      idNumber: details.idNumber ?? existing?.idNumber ?? '',
      isActive: account.isActive,
    };

    if (existing) {
      await this.prisma.pagoMovilConfig.update({
        where: { organizationId },
        data: payload,
      });
      return;
    }

    await this.prisma.pagoMovilConfig.create({
      data: {
        organizationId,
        ...payload,
        exchangeRate: 0,
      },
    });
  }

  private toLegacyConfig(account: AccountRow) {
    const details = this.asDetails(account.details);
    return {
      id: account.id,
      organizationId: account.organizationId,
      phoneNumber: details.phoneNumber ?? '',
      bankId: details.bankId ?? '',
      idNumber: details.idNumber ?? '',
      exchangeRate: 0,
      isActive: account.isActive,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }

  private asDetails(details: Prisma.JsonValue): Record<string, string> {
    if (!details || typeof details !== 'object' || Array.isArray(details)) {
      return {};
    }
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(details)) {
      if (typeof value === 'string') result[key] = value;
    }
    return result;
  }
}
