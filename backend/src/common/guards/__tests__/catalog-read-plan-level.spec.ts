import 'reflect-metadata';
import { PLAN_LEVEL_KEY } from '../../decorators/plan-level.decorator';
import { BatchesController } from '../../../modules/batches/batches.controller';
import { BrandsController } from '../../../modules/brands/brands.controller';
import { CashRegisterController } from '../../../modules/cash-register/cash-register.controller';
import { CategoriesController } from '../../../modules/categories/categories.controller';
import { ProductsController } from '../../../modules/products/products.controller';
import { StocksController } from '../../../modules/stocks/stocks.controller';
import { SuppliersController } from '../../../modules/suppliers/suppliers.controller';
import { TaxesController } from '../../../modules/taxes/taxes.controller';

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

describe('Free-plan catalog and inventory reads', () => {
  const readable: Array<[ControllerClass, string[]]> = [
    [CategoriesController, ['findAll', 'findOne']],
    [BrandsController, ['findAll', 'findOne']],
    [TaxesController, ['findAll', 'findOne']],
    [ProductsController, ['findAll', 'findOne']],
    [StocksController, ['findAll', 'findOne', 'getAlerts', 'findKardex']],
    [BatchesController, ['findAll', 'findOne']],
    [SuppliersController, ['findAll', 'findOne']],
    [
      CashRegisterController,
      ['findAll', 'findOne', 'myActiveSession', 'findSessions'],
    ],
  ];

  it.each(readable)(
    '%p GET handlers are available on the Free plan',
    (controller, methods) => {
      for (const method of methods) {
        expect(effectivePlanLevel(controller, method)).toBe('free');
      }
    },
  );

  it('keeps catalog writes on Starter and inventory writes on Professional', () => {
    expect(effectivePlanLevel(CategoriesController, 'create')).toBe('starter');
    expect(effectivePlanLevel(BrandsController, 'create')).toBe('starter');
    expect(effectivePlanLevel(TaxesController, 'create')).toBe('starter');
    expect(effectivePlanLevel(ProductsController, 'create')).toBe('starter');
    expect(effectivePlanLevel(SuppliersController, 'create')).toBe('starter');
    expect(effectivePlanLevel(CashRegisterController, 'create')).toBe(
      'starter',
    );
    expect(effectivePlanLevel(StocksController, 'create')).toBe('professional');
    expect(effectivePlanLevel(BatchesController, 'create')).toBe(
      'professional',
    );
  });
});
