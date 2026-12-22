import 'reflect-metadata';
import { PLAN_LEVEL_KEY } from '../../decorators/plan-level.decorator';
import { AssistantController } from '../../../modules/assistant/assistant.controller';
import { BatchesController } from '../../../modules/batches/batches.controller';
import { CompaniesController } from '../../../modules/companies/companies.controller';
import { ExchangeRatesController } from '../../../modules/exchange-rates/exchange-rates.controller';
import { PagoMovilTransactionController } from '../../../modules/pago-movil/pago-movil-transaction.controller';
import { PurchaseOrdersController } from '../../../modules/purchase-orders/purchase-orders.controller';
import { ReportsController } from '../../../modules/reports/reports.controller';
import { SuppliersController } from '../../../modules/suppliers/suppliers.controller';
import { AccountsReceivableController } from '../../../modules/accounts-receivable/accounts-receivable.controller';
import { ProductsController } from '../../../modules/products/products.controller';
import { StocksController } from '../../../modules/stocks/stocks.controller';

type ControllerClass = new (...args: never[]) => object;

function effectivePlanLevel(
  controller: ControllerClass,
  method: string,
): string | undefined {
  const handler = (controller.prototype as Record<string, unknown>)[method];
  return (
    (typeof handler === 'function'
      ? Reflect.getMetadata(PLAN_LEVEL_KEY, handler)
      : undefined) ?? Reflect.getMetadata(PLAN_LEVEL_KEY, controller)
  );
}

describe('approved plan feature matrix', () => {
  it('lets Básico read purchase orders and suppliers, and write them from Negocio', () => {
    expect(effectivePlanLevel(PurchaseOrdersController, 'findAll')).toBe(
      'basico',
    );
    expect(effectivePlanLevel(PurchaseOrdersController, 'findOne')).toBe(
      'basico',
    );
    expect(effectivePlanLevel(PurchaseOrdersController, 'create')).toBe(
      'negocio',
    );
    expect(effectivePlanLevel(PurchaseOrdersController, 'update')).toBe(
      'negocio',
    );
    expect(effectivePlanLevel(PurchaseOrdersController, 'receive')).toBe(
      'negocio',
    );
    expect(effectivePlanLevel(SuppliersController, 'findAll')).toBe('basico');
    expect(effectivePlanLevel(SuppliersController, 'findOne')).toBe('basico');
    expect(effectivePlanLevel(SuppliersController, 'create')).toBe('negocio');
    expect(effectivePlanLevel(SuppliersController, 'update')).toBe('negocio');
  });

  it('unlocks batches, exchange-rate writes, and fixed reports on Negocio', () => {
    expect(effectivePlanLevel(BatchesController, 'findAll')).toBe('basico');
    expect(effectivePlanLevel(BatchesController, 'create')).toBe('negocio');
    expect(effectivePlanLevel(BatchesController, 'update')).toBe('negocio');
    expect(effectivePlanLevel(ExchangeRatesController, 'findLatest')).toBe(
      'basico',
    );
    expect(effectivePlanLevel(ExchangeRatesController, 'findAll')).toBe(
      'basico',
    );
    expect(effectivePlanLevel(ExchangeRatesController, 'create')).toBe(
      'negocio',
    );
    expect(effectivePlanLevel(ExchangeRatesController, 'syncFromApi')).toBe(
      'negocio',
    );
    expect(effectivePlanLevel(ReportsController, 'generate')).toBe('negocio');
    expect(effectivePlanLevel(ReportsController, 'findAll')).toBe('negocio');
    expect(effectivePlanLevel(ReportsController, 'getTypes')).toBe('negocio');
  });

  it('keeps the dynamic report builder, companies writes, assistant, and Pago Móvil on Profesional', () => {
    expect(effectivePlanLevel(ReportsController, 'getDynamicCatalog')).toBe(
      'profesional',
    );
    expect(effectivePlanLevel(ReportsController, 'queryDynamic')).toBe(
      'profesional',
    );
    expect(effectivePlanLevel(ReportsController, 'listSaved')).toBe(
      'profesional',
    );
    expect(effectivePlanLevel(ReportsController, 'createSaved')).toBe(
      'profesional',
    );
    expect(effectivePlanLevel(CompaniesController, 'findMine')).toBe('basico');
    expect(effectivePlanLevel(CompaniesController, 'findAll')).toBe('basico');
    expect(effectivePlanLevel(CompaniesController, 'findOne')).toBe('basico');
    expect(effectivePlanLevel(CompaniesController, 'listCompanyUsers')).toBe(
      'profesional',
    );
    expect(effectivePlanLevel(CompaniesController, 'create')).toBe(
      'profesional',
    );
    expect(effectivePlanLevel(CompaniesController, 'update')).toBe(
      'profesional',
    );
    expect(effectivePlanLevel(AssistantController, 'latest')).toBe(
      'profesional',
    );
    expect(effectivePlanLevel(AssistantController, 'send')).toBe('profesional');
    expect(effectivePlanLevel(PagoMovilTransactionController, 'findAll')).toBe(
      'profesional',
    );
  });

  it('includes accounts receivable on Básico', () => {
    expect(effectivePlanLevel(AccountsReceivableController, 'findAll')).toBe(
      'basico',
    );
  });

  it('lets Básico create and edit products and basic inventory', () => {
    expect(effectivePlanLevel(ProductsController, 'findAll')).toBe('basico');
    expect(effectivePlanLevel(ProductsController, 'create')).toBe('basico');
    expect(effectivePlanLevel(ProductsController, 'update')).toBe('basico');
    expect(effectivePlanLevel(ProductsController, 'remove')).toBe('basico');
    expect(effectivePlanLevel(StocksController, 'findAll')).toBe('basico');
    expect(effectivePlanLevel(StocksController, 'create')).toBe('basico');
    expect(effectivePlanLevel(StocksController, 'update')).toBe('basico');
    expect(effectivePlanLevel(StocksController, 'remove')).toBe('basico');
  });
});
