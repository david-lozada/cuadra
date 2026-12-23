import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus } from '@nestjs/common';
import { SalesService } from '../sales.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { DashboardService } from '../../dashboard/dashboard.service';
import { StocksService } from '../../stocks/stocks.service';
import { CreateSaleDto } from '../dto/create-sale.dto';
import { UpdateSaleDto } from '../dto/update-sale.dto';

describe('SalesService', () => {
  let service: SalesService;

  const mockOrgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const mockUserId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const saleId = '00000000-0000-0000-0000-000000000001';
  const mockContext = {
    getCurrent: () => ({
      organizationId: mockOrgId,
      userId: mockUserId,
      orgRole: 'employee',
    }),
  };

  const mockPrisma = {
    sale: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $queryRaw: jest.fn(),
    stock: {
      updateMany: jest.fn(),
      aggregate: jest.fn(),
    },
    product: {
      findMany: jest.fn(),
      update: jest.fn(),
    },
    customer: {
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const mockAuditLog = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  const mockDashboard = {
    notifySaleCreated: jest.fn(),
  };

  const mockStocks = {
    issue: jest.fn().mockResolvedValue(undefined),
    restoreSale: jest.fn().mockResolvedValue(undefined),
  };

  afterEach(() => {
    mockContext.getCurrent = () => ({
      organizationId: mockOrgId,
      userId: mockUserId,
      orgRole: 'employee',
    });
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SalesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ContextService, useValue: mockContext },
        { provide: AuditLogService, useValue: mockAuditLog },
        { provide: DashboardService, useValue: mockDashboard },
        { provide: StocksService, useValue: mockStocks },
      ],
    }).compile();

    service = module.get<SalesService>(SalesService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    const dto = {
      code: 'FAC-001',
      date: '2026-01-01',
      amount: 100,
      amountUsd: 2,
      exchangeRate: 50,
      status: 1,
      totalTax: 16,
      totalTaxUsd: 0.32,
      items: [
        {
          productId: '00000000-0000-0000-0000-000000000099',
          quantity: 2,
          unitPrice: 50,
          unitPriceUsd: 1,
          subtotal: 100,
          subtotalUsd: 2,
          taxPercentage: 16,
          taxAmount: 16,
          taxAmountUsd: 0.32,
        },
      ],
    } as CreateSaleDto;

    const productSnapshot = {
      id: '00000000-0000-0000-0000-000000000099',
      baseCost: 5,
      tax: { name: 'IVA', percentage: 16 },
    };

    const createdSale = {
      id: saleId,
      status: 'DRAFT',
      code: '00001',
      details: [],
      customer: null,
      payments: [],
    };

    function mockCreateTx(overrides?: {
      existing?: unknown;
      lastValue?: number;
      session?: {
        id: string;
        organization_id: string;
        status: string;
        user_id?: string;
        company_id?: string | null;
      } | null;
      created?: Record<string, unknown>;
    }) {
      const saleCreate = jest.fn().mockResolvedValue({
        ...createdSale,
        ...dto,
        ...(overrides?.created ?? {}),
      });
      const queryRaw = jest
        .fn()
        .mockImplementation(async (strings: TemplateStringsArray) => {
          const sql = strings.join(' ');
          if (sql.includes('caja_aperturas')) {
            return overrides?.session === null
              ? []
              : [
                  overrides?.session ?? {
                    id: 'session-1',
                    organization_id: mockOrgId,
                    status: 'abierta',
                    user_id: mockUserId,
                    company_id: null,
                  },
                ];
          }
          return [{ last_value: overrides?.lastValue ?? 1 }];
        });
      mockPrisma.sale.findFirst.mockResolvedValue(overrides?.existing ?? null);
      mockPrisma.$transaction.mockImplementation(
        async (fn: (tx: unknown) => Promise<unknown>) => {
          const tx = {
            sale: {
              findFirst: jest
                .fn()
                .mockResolvedValue(overrides?.existing ?? null),
              create: saleCreate,
            },
            stock: {
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
              aggregate: jest
                .fn()
                .mockResolvedValue({ _sum: { existence: 0 } }),
            },
            product: {
              findMany: jest.fn().mockResolvedValue([productSnapshot]),
              update: jest.fn().mockResolvedValue({}),
            },
            accountsReceivable: { create: jest.fn(), updateMany: jest.fn() },
            casheaReceivable: {
              create: jest.fn().mockResolvedValue({ id: 'cashea-1' }),
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            $queryRaw: queryRaw,
          };
          return fn(tx);
        },
      );
      return { saleCreate, queryRaw };
    }

    it('debe crear una venta en estado DRAFT con los items proporcionados', async () => {
      mockCreateTx();

      const result = await service.create(dto);
      expect(result).toBeDefined();
      expect(mockAuditLog.log).toHaveBeenCalledWith({
        organizationId: mockOrgId,
        action: 'CREATE',
        entity: 'Sale',
        entityId: expect.any(String),
      });
    });

    it('debe devolver la venta original al reintentar el mismo clientMutationId sin descontar stock otra vez', async () => {
      const existing = {
        ...createdSale,
        clientMutationId: '11111111-1111-1111-1111-111111111111',
      };
      mockPrisma.sale.findFirst.mockResolvedValue(existing);

      const result = await service.create({
        ...dto,
        clientMutationId: '11111111-1111-1111-1111-111111111111',
      });

      expect(result).toEqual(existing);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockStocks.issue).not.toHaveBeenCalled();
      expect(mockAuditLog.log).not.toHaveBeenCalled();
    });

    it('debe asignar códigos secuenciales únicos por organización', async () => {
      const { saleCreate } = mockCreateTx({ lastValue: 7 });
      await service.create(dto);
      expect(saleCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ code: '00007' }),
        }),
      );
    });

    it('debe emitir de inmediato las ventas POS con registerSessionId', async () => {
      const sessionId = '22222222-2222-2222-2222-222222222222';
      const { saleCreate } = mockCreateTx({
        created: { status: 'ISSUED', registerSessionId: sessionId },
      });
      await service.create({ ...dto, registerSessionId: sessionId });
      expect(saleCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'ISSUED' }),
        }),
      );
    });

    it('debe lanzar SALE_008 si la sesión de caja está cerrada', async () => {
      mockCreateTx({
        session: {
          id: '22222222-2222-2222-2222-222222222222',
          organization_id: mockOrgId,
          status: 'cerrada',
        },
      });
      await expect(
        service.create({
          ...dto,
          registerSessionId: '22222222-2222-2222-2222-222222222222',
        }),
      ).rejects.toMatchObject({ errorCode: 'SALE_008' });
    });

    it('debe lanzar SALE_008 si el cobro POS no trae sesión de caja', async () => {
      mockCreateTx();
      await expect(
        service.create(dto, { issueImmediately: true }),
      ).rejects.toMatchObject({ errorCode: 'SALE_008' });
    });

    it('debe lanzar SALE_008 si la sesión pertenece a otro cajero', async () => {
      mockCreateTx({
        session: {
          id: '22222222-2222-2222-2222-222222222222',
          organization_id: mockOrgId,
          status: 'abierta',
          user_id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
        },
      });
      await expect(
        service.create({
          ...dto,
          registerSessionId: '22222222-2222-2222-2222-222222222222',
        }),
      ).rejects.toMatchObject({ errorCode: 'SALE_008' });
    });

    it('debe lanzar SALE_008 si la sesión es de otra empresa activa', async () => {
      mockContext.getCurrent = () => ({
        organizationId: mockOrgId,
        userId: mockUserId,
        orgRole: 'employee',
        companyId: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
      });
      mockCreateTx({
        session: {
          id: '22222222-2222-2222-2222-222222222222',
          organization_id: mockOrgId,
          status: 'abierta',
          user_id: mockUserId,
          company_id: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
        },
      });
      await expect(
        service.create({
          ...dto,
          registerSessionId: '22222222-2222-2222-2222-222222222222',
        }),
      ).rejects.toMatchObject({ errorCode: 'SALE_008' });
      mockContext.getCurrent = () => ({
        organizationId: mockOrgId,
        userId: mockUserId,
        orgRole: 'employee',
      });
    });

    const withholdingCustomerId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

    function withholdingSaleDto(
      overrides: Partial<CreateSaleDto> = {},
    ): CreateSaleDto {
      return {
        ...dto,
        idCustomer: withholdingCustomerId,
        withholdingPercentage: 75,
        withholdingAmount: 12,
        withholdingAmountUsd: 0.24,
        ...overrides,
      };
    }

    it.each([75, 100] as const)(
      'acepta una venta con retención IVA al %s% si el cliente es agente de retención',
      async (withholdingPercentage) => {
        mockCreateTx();
        mockPrisma.customer.findFirst.mockResolvedValue({
          id: withholdingCustomerId,
          isWithholdingAgent: true,
          withholdingPercentage,
        });
        const withholdingAmount = withholdingPercentage === 75 ? 12 : 16;
        const withholdingAmountUsd = withholdingPercentage === 75 ? 0.24 : 0.32;

        const result = await service.create(
          withholdingSaleDto({
            withholdingPercentage,
            withholdingAmount,
            withholdingAmountUsd,
          }),
        );

        expect(result).toBeDefined();
        expect(mockPrisma.customer.findFirst).toHaveBeenCalledWith({
          where: {
            id: withholdingCustomerId,
            organizationId: mockOrgId,
          },
        });
      },
    );

    it('acepta una venta de mostrador sin cliente ni retención', async () => {
      mockCreateTx();

      const result = await service.create({
        ...dto,
        withholdingPercentage: 0,
        withholdingAmount: 0,
        withholdingAmountUsd: 0,
      });

      expect(result).toBeDefined();
      expect(mockPrisma.customer.findFirst).not.toHaveBeenCalled();
    });

    it('acepta una venta de un cliente que no es agente de retención', async () => {
      mockCreateTx();

      const result = await service.create({
        ...dto,
        idCustomer: withholdingCustomerId,
      });

      expect(result).toBeDefined();
      expect(mockPrisma.customer.findFirst).not.toHaveBeenCalled();
    });

    it('rechaza retención IVA sin cliente', async () => {
      mockCreateTx();

      await expect(
        service.create(
          withholdingSaleDto({
            idCustomer: undefined,
          }),
        ),
      ).rejects.toMatchObject({
        errorCode: 'SALE_009',
        status: HttpStatus.BAD_REQUEST,
      });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('rechaza retención IVA si el cliente no es agente de retención', async () => {
      mockCreateTx();
      mockPrisma.customer.findFirst.mockResolvedValue({
        id: withholdingCustomerId,
        isWithholdingAgent: false,
        withholdingPercentage: 75,
      });

      await expect(service.create(withholdingSaleDto())).rejects.toMatchObject({
        errorCode: 'SALE_010',
        status: HttpStatus.BAD_REQUEST,
      });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('rechaza retención IVA si el cliente no pertenece a la organización', async () => {
      mockCreateTx();
      mockPrisma.customer.findFirst.mockResolvedValue(null);

      await expect(service.create(withholdingSaleDto())).rejects.toMatchObject({
        errorCode: 'SALE_010',
        status: HttpStatus.BAD_REQUEST,
      });
    });

    it('rechaza un porcentaje de retención distinto al configurado en el cliente', async () => {
      mockCreateTx();
      mockPrisma.customer.findFirst.mockResolvedValue({
        id: withholdingCustomerId,
        isWithholdingAgent: true,
        withholdingPercentage: 100,
      });

      await expect(service.create(withholdingSaleDto())).rejects.toMatchObject({
        errorCode: 'SALE_011',
        status: HttpStatus.BAD_REQUEST,
      });
    });
  });

  describe('update', () => {
    const updateDto = {
      code: 'FAC-001-UPD',
      date: '2026-01-02',
    } as UpdateSaleDto;

    it('debe permitir modificar una venta en estado DRAFT', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue({
        id: saleId,
        status: 'DRAFT',
        organizationId: mockOrgId,
      });
      mockPrisma.sale.update.mockResolvedValue({
        id: saleId,
        code: 'FAC-001-UPD',
      });

      const result = await service.update(saleId, updateDto);
      expect(result).toBeDefined();
    });

    it('debe lanzar SALE_001 si la venta está emitida (ISSUED)', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue({
        id: saleId,
        status: 'ISSUED',
        organizationId: mockOrgId,
      });

      await expect(service.update(saleId, updateDto)).rejects.toMatchObject({
        errorCode: 'SALE_001',
        status: HttpStatus.FORBIDDEN,
      });
    });

    it('debe lanzar SALE_001 si la venta está anulada (ANNULLED)', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue({
        id: saleId,
        status: 'ANNULLED',
        organizationId: mockOrgId,
      });

      await expect(service.update(saleId, updateDto)).rejects.toMatchObject({
        errorCode: 'SALE_001',
        status: HttpStatus.FORBIDDEN,
      });
    });

    it('debe lanzar SALE_002 si la venta no existe', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue(null);

      await expect(service.update(saleId, updateDto)).rejects.toMatchObject({
        errorCode: 'SALE_002',
        status: HttpStatus.NOT_FOUND,
      });
    });
  });

  describe('findOne', () => {
    it('debe retornar la venta con details, customer y payments', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue({
        id: saleId,
        details: [],
        customer: null,
        payments: [],
      });

      const result = await service.findOne(saleId);
      expect(result).toBeDefined();
    });

    it('debe lanzar SALE_002 si no encuentra la venta', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue(null);

      await expect(service.findOne(saleId)).rejects.toMatchObject({
        errorCode: 'SALE_002',
        status: HttpStatus.NOT_FOUND,
      });
    });
  });

  describe('findAll', () => {
    it('debe filtrar por organizationId', async () => {
      mockPrisma.sale.findMany.mockResolvedValue([
        { id: saleId, details: [], customer: null },
      ]);
      mockPrisma.sale.count.mockResolvedValue(1);

      await service.findAll();
      expect(mockPrisma.sale.count).toHaveBeenCalledWith({
        where: { organizationId: mockOrgId },
      });
    });

    it('debe filtrar por código o nombre de cliente', async () => {
      mockPrisma.sale.findMany.mockResolvedValue([]);
      mockPrisma.sale.count.mockResolvedValue(0);

      await service.findAll({ search: '00012' });
      expect(mockPrisma.sale.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organizationId: mockOrgId,
            AND: [
              {
                OR: [
                  { code: { contains: '00012', mode: 'insensitive' } },
                  {
                    customer: {
                      is: {
                        firstName: { contains: '00012', mode: 'insensitive' },
                      },
                    },
                  },
                  {
                    customer: {
                      is: {
                        lastName: { contains: '00012', mode: 'insensitive' },
                      },
                    },
                  },
                ],
              },
            ],
          }),
        }),
      );
    });
  });

  describe('issue', () => {
    const productId = '00000000-0000-0000-0000-000000000099';

    function draftSale() {
      return {
        id: saleId,
        status: 'DRAFT',
        organizationId: mockOrgId,
        code: '00001',
        details: [{ idProduct: productId, quantity: 2 }],
        customer: null,
      };
    }

    it('pasa una venta DRAFT a ISSUED sin volver a descontar stock ni abrir otra CXC', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue(draftSale());
      const arCreate = jest.fn();
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      const readBack = jest
        .fn()
        .mockResolvedValue({ ...draftSale(), status: 'ISSUED' });
      mockPrisma.$transaction.mockImplementation(
        async (fn: (tx: unknown) => Promise<unknown>) =>
          fn({
            sale: { updateMany, findFirst: readBack },
            accountsReceivable: { create: arCreate, updateMany: jest.fn() },
          }),
      );

      const result = await service.issue(saleId);

      expect(result).toEqual(expect.objectContaining({ status: 'ISSUED' }));
      expect(updateMany).toHaveBeenCalledWith({
        where: {
          id: saleId,
          organizationId: mockOrgId,
          OR: [{ status: 'DRAFT' }, { status: null }],
        },
        data: { status: 'ISSUED' },
      });
      expect(mockStocks.issue).not.toHaveBeenCalled();
      expect(mockStocks.restoreSale).not.toHaveBeenCalled();
      expect(arCreate).not.toHaveBeenCalled();
      expect(mockAuditLog.log).toHaveBeenCalledWith({
        organizationId: mockOrgId,
        action: 'ISSUE',
        entity: 'Sale',
        entityId: saleId,
      });
    });

    it('debe lanzar SALE_003 si la venta no tiene ítems', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue({
        ...draftSale(),
        details: [],
      });

      await expect(service.issue(saleId)).rejects.toMatchObject({
        errorCode: 'SALE_003',
        status: HttpStatus.BAD_REQUEST,
      });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('debe lanzar SALE_001 si la venta ya está emitida o anulada', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue({
        ...draftSale(),
        status: 'ISSUED',
      });
      await expect(service.issue(saleId)).rejects.toMatchObject({
        errorCode: 'SALE_001',
        status: HttpStatus.FORBIDDEN,
      });

      mockPrisma.sale.findFirst.mockResolvedValue({
        ...draftSale(),
        status: 'ANNULLED',
      });
      await expect(service.issue(saleId)).rejects.toMatchObject({
        errorCode: 'SALE_001',
        status: HttpStatus.FORBIDDEN,
      });
      expect(mockStocks.issue).not.toHaveBeenCalled();
    });

    it('debe lanzar SALE_002 si la venta no existe', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue(null);

      await expect(service.issue(saleId)).rejects.toMatchObject({
        errorCode: 'SALE_002',
        status: HttpStatus.NOT_FOUND,
      });
    });

    it('debe lanzar SALE_001 si otro proceso ya cambió el estado', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue(draftSale());
      mockPrisma.$transaction.mockImplementation(
        async (fn: (tx: unknown) => Promise<unknown>) =>
          fn({
            sale: {
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
              findFirst: jest.fn(),
            },
            accountsReceivable: { create: jest.fn(), updateMany: jest.fn() },
          }),
      );

      await expect(service.issue(saleId)).rejects.toMatchObject({
        errorCode: 'SALE_001',
        status: HttpStatus.FORBIDDEN,
      });
      expect(mockStocks.issue).not.toHaveBeenCalled();
    });
  });

  describe('annul', () => {
    const productId = '00000000-0000-0000-0000-000000000099';
    const reason = 'Cliente desistió';

    function issuedSale() {
      return {
        id: saleId,
        status: 'ISSUED',
        organizationId: mockOrgId,
        code: '00001',
        details: [{ idProduct: productId, quantity: 2 }],
        customer: null,
      };
    }

    it('anula una venta ISSUED, repone stock y cierra la CXC', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue(issuedSale());
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      const arUpdate = jest.fn().mockResolvedValue({ count: 1 });
      const readBack = jest.fn().mockResolvedValue({
        ...issuedSale(),
        status: 'ANNULLED',
        annulmentReason: reason,
      });
      let txSale: { updateMany: jest.Mock };
      mockPrisma.$transaction.mockImplementation(
        async (fn: (tx: unknown) => Promise<unknown>) => {
          txSale = {
            updateMany,
            findFirst: readBack,
          } as { updateMany: jest.Mock };
          return fn({
            sale: txSale,
            accountsReceivable: { updateMany: arUpdate },
            casheaReceivable: {
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
          });
        },
      );

      const result = await service.annul(saleId, `  ${reason}  `);

      expect(result).toEqual(
        expect.objectContaining({
          status: 'ANNULLED',
          annulmentReason: reason,
        }),
      );
      expect(updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: saleId,
            organizationId: mockOrgId,
            status: 'ISSUED',
          },
          data: expect.objectContaining({
            status: 'ANNULLED',
            annulmentReason: reason,
            annulledAt: expect.any(Date),
          }),
        }),
      );
      expect(mockStocks.restoreSale).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          organizationId: mockOrgId,
          saleId,
          lines: [{ productId, quantity: 2 }],
          observation: 'Devolución por anulación',
        }),
      );
      expect(arUpdate).toHaveBeenCalledWith({
        where: {
          idSale: saleId,
          organizationId: mockOrgId,
          deletedAt: null,
        },
        data: { deletedAt: expect.any(Date) },
      });
      expect(mockAuditLog.log).toHaveBeenCalledWith({
        organizationId: mockOrgId,
        action: 'ANNUL',
        entity: 'Sale',
        entityId: saleId,
        metadata: { reason },
      });
    });

    it('debe lanzar SALE_006 si el motivo está vacío', async () => {
      await expect(service.annul(saleId, '   ')).rejects.toMatchObject({
        errorCode: 'SALE_006',
        status: HttpStatus.BAD_REQUEST,
      });
      expect(mockPrisma.sale.findFirst).not.toHaveBeenCalled();
      expect(mockStocks.restoreSale).not.toHaveBeenCalled();
    });

    it('debe lanzar SALE_001 si la venta no está emitida', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue({
        ...issuedSale(),
        status: 'DRAFT',
      });
      await expect(service.annul(saleId, reason)).rejects.toMatchObject({
        errorCode: 'SALE_001',
        status: HttpStatus.FORBIDDEN,
      });

      mockPrisma.sale.findFirst.mockResolvedValue({
        ...issuedSale(),
        status: 'ANNULLED',
      });
      await expect(service.annul(saleId, reason)).rejects.toMatchObject({
        errorCode: 'SALE_001',
        status: HttpStatus.FORBIDDEN,
      });
      expect(mockStocks.restoreSale).not.toHaveBeenCalled();
    });

    it('debe lanzar SALE_002 si la venta no existe', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue(null);

      await expect(service.annul(saleId, reason)).rejects.toMatchObject({
        errorCode: 'SALE_002',
        status: HttpStatus.NOT_FOUND,
      });
    });
  });

  describe('remove', () => {
    const productId = '00000000-0000-0000-0000-000000000099';

    it('debe lanzar SALE_001 al borrar una venta ISSUED o ANNULLED', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue({
        id: saleId,
        status: 'ISSUED',
        organizationId: mockOrgId,
        details: [{ idProduct: productId, quantity: 1 }],
      });

      await expect(service.remove(saleId)).rejects.toMatchObject({
        errorCode: 'SALE_001',
        status: HttpStatus.FORBIDDEN,
      });

      mockPrisma.sale.findFirst.mockResolvedValue({
        id: saleId,
        status: 'ANNULLED',
        organizationId: mockOrgId,
        details: [{ idProduct: productId, quantity: 1 }],
      });
      await expect(service.remove(saleId)).rejects.toMatchObject({
        errorCode: 'SALE_001',
        status: HttpStatus.FORBIDDEN,
      });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockStocks.restoreSale).not.toHaveBeenCalled();
    });

    it('borra un borrador, repone stock y cierra la CXC', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue({
        id: saleId,
        status: 'DRAFT',
        organizationId: mockOrgId,
        details: [{ idProduct: productId, quantity: 3 }],
      });
      const saleDelete = jest.fn().mockResolvedValue({});
      const arUpdate = jest.fn().mockResolvedValue({ count: 1 });
      mockPrisma.$transaction.mockImplementation(
        async (fn: (tx: unknown) => Promise<unknown>) =>
          fn({
            sale: { delete: saleDelete },
            accountsReceivable: { updateMany: arUpdate },
            casheaReceivable: {
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
          }),
      );

      await service.remove(saleId);

      expect(mockStocks.restoreSale).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          organizationId: mockOrgId,
          saleId,
          lines: [{ productId, quantity: 3 }],
        }),
      );
      expect(arUpdate).toHaveBeenCalledWith({
        where: {
          idSale: saleId,
          organizationId: mockOrgId,
          deletedAt: null,
        },
        data: { deletedAt: expect.any(Date) },
      });
      expect(saleDelete).toHaveBeenCalledWith({
        where: { id: saleId, organizationId: mockOrgId },
      });
      const restoreArg = mockStocks.restoreSale.mock.calls[0][1] as {
        observation?: string;
      };
      expect(restoreArg.observation).toBeUndefined();
    });
  });

  describe('Cashea mixed payment', () => {
    const sessionId = '22222222-2222-2222-2222-222222222222';
    const casheaDto = {
      code: 'FAC-001',
      date: '2026-01-01',
      amount: 100,
      amountUsd: 2,
      exchangeRate: 50,
      paymentMethod: 5,
      status: 1,
      totalTax: 16,
      totalTaxUsd: 0.32,
      registerSessionId: sessionId,
      items: [
        {
          productId: '00000000-0000-0000-0000-000000000099',
          quantity: 2,
          unitPrice: 50,
          unitPriceUsd: 1,
          subtotal: 100,
          subtotalUsd: 2,
          taxPercentage: 16,
          taxAmount: 16,
          taxAmountUsd: 0.32,
        },
      ],
      payments: [
        { method: 1, amount: 69.6, currency: 'VES' },
        {
          method: 7,
          amount: 46.4,
          currency: 'VES',
          reference: 'CSH-1001',
          meta: {
            casheaLevel: 1,
            downPaymentPercent: 60,
            casheaLine: 'principal',
          },
        },
      ],
    } as CreateSaleDto;

    it('creates a pending CasheaReceivable without requiring a customer', async () => {
      const casheaCreate = jest.fn().mockResolvedValue({ id: 'cashea-1' });
      const arCreate = jest.fn();
      mockPrisma.sale.findFirst.mockResolvedValue(null);
      mockPrisma.$transaction.mockImplementation(
        async (fn: (tx: unknown) => Promise<unknown>) => {
          const tx = {
            sale: {
              findFirst: jest.fn().mockResolvedValue(null),
              create: jest.fn().mockResolvedValue({
                id: saleId,
                status: 'ISSUED',
                code: '00001',
                companyId: null,
                details: [],
                customer: null,
                payments: casheaDto.payments,
              }),
            },
            product: {
              findMany: jest.fn().mockResolvedValue([
                {
                  id: '00000000-0000-0000-0000-000000000099',
                  baseCost: 5,
                  tax: { name: 'IVA', percentage: 16 },
                },
              ]),
            },
            accountsReceivable: { create: arCreate },
            casheaReceivable: { create: casheaCreate },
            $queryRaw: jest
              .fn()
              .mockImplementation(async (strings: TemplateStringsArray) => {
                const sql = strings.join(' ');
                if (sql.includes('caja_aperturas')) {
                  return [
                    {
                      id: sessionId,
                      organization_id: mockOrgId,
                      status: 'abierta',
                      user_id: mockUserId,
                      company_id: null,
                    },
                  ];
                }
                return [{ last_value: 1 }];
              }),
          };
          return fn(tx);
        },
      );

      const result = await service.create(casheaDto);
      expect(result).toBeDefined();
      expect(arCreate).not.toHaveBeenCalled();
      expect(casheaCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organizationId: mockOrgId,
          saleId,
          orderCode: 'CSH-1001',
          financedAmount: 46.4,
          currency: 'VES',
          casheaLevel: 1,
          downPaymentPercent: 60,
          casheaLine: 'principal',
          status: 'pending',
          cashRegisterSessionId: sessionId,
        }),
      });
    });

    it('rejects a Cashea line without an order code', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue(null);
      mockPrisma.$transaction.mockImplementation(
        async (fn: (tx: unknown) => Promise<unknown>) => {
          const tx = {
            sale: {
              findFirst: jest.fn().mockResolvedValue(null),
              create: jest.fn().mockResolvedValue({
                id: saleId,
                status: 'ISSUED',
                code: '00001',
                companyId: null,
                details: [],
                customer: null,
                payments: [],
              }),
            },
            product: {
              findMany: jest.fn().mockResolvedValue([
                {
                  id: '00000000-0000-0000-0000-000000000099',
                  baseCost: 5,
                  tax: { name: 'IVA', percentage: 16 },
                },
              ]),
            },
            accountsReceivable: { create: jest.fn() },
            casheaReceivable: { create: jest.fn() },
            $queryRaw: jest
              .fn()
              .mockImplementation(async (strings: TemplateStringsArray) => {
                const sql = strings.join(' ');
                if (sql.includes('caja_aperturas')) {
                  return [
                    {
                      id: sessionId,
                      organization_id: mockOrgId,
                      status: 'abierta',
                      user_id: mockUserId,
                      company_id: null,
                    },
                  ];
                }
                return [{ last_value: 1 }];
              }),
          };
          return fn(tx);
        },
      );

      await expect(
        service.create({
          ...casheaDto,
          payments: [
            { method: 1, amount: 69.6, currency: 'VES' },
            { method: 7, amount: 46.4, currency: 'VES' },
          ],
        }),
      ).rejects.toMatchObject({ errorCode: 'SALE_012' });
    });

    it('marks the CasheaReceivable credit_note when the sale is annulled', async () => {
      mockPrisma.sale.findFirst.mockResolvedValue({
        id: saleId,
        status: 'ISSUED',
        organizationId: mockOrgId,
        code: '00001',
        details: [
          { idProduct: '00000000-0000-0000-0000-000000000099', quantity: 2 },
        ],
        customer: null,
      });
      const casheaUpdate = jest.fn().mockResolvedValue({ count: 1 });
      mockPrisma.$transaction.mockImplementation(
        async (fn: (tx: unknown) => Promise<unknown>) =>
          fn({
            sale: {
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
              findFirst: jest.fn().mockResolvedValue({
                id: saleId,
                status: 'ANNULLED',
              }),
            },
            accountsReceivable: {
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            casheaReceivable: { updateMany: casheaUpdate },
          }),
      );

      await service.annul(saleId, 'Cliente desistió');
      expect(casheaUpdate).toHaveBeenCalledWith({
        where: {
          saleId,
          organizationId: mockOrgId,
          status: { in: ['pending', 'settled'] },
        },
        data: { status: 'credit_note' },
      });
    });
  });
});
