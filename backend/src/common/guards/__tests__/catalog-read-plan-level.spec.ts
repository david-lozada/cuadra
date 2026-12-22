import 'reflect-metadata';
import { PLAN_LEVEL_KEY } from '../../decorators/plan-level.decorator';
import { BatchesController } from '../../../modules/batches/batches.controller';
import { BrandsController } from '../../../modules/brands/brands.controller';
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

describe('Básico-plan catalog and inventory reads', () => {
  const readable: Array<[ControllerClass, string[]]> = [
    [CategoriesController, ['findAll', 'findOne']],
    [BrandsController, ['findAll', 'findOne']],
    [TaxesController, ['findAll', 'findOne']],
    [ProductsController, ['findAll', 'findOne']],
    [StocksController, ['findAll', 'findOne', 'getAlerts', 'findKardex']],
    [BatchesController, ['findAll', 'findOne']],
    [SuppliersController, ['findAll', 'findOne']],
  ];

  it.each(readable)(
    '%p GET handlers are available on the Básico plan',
    (controller, methods) => {
      for (const method of methods) {
        expect(effectivePlanLevel(controller, method)).toBe('basico');
      }
    },
  );

  it('lets Básico write products and basic inventory, and keeps remaining catalog writes on Negocio', () => {
    expect(effectivePlanLevel(ProductsController, 'create')).toBe('basico');
    expect(effectivePlanLevel(ProductsController, 'update')).toBe('basico');
    expect(effectivePlanLevel(ProductsController, 'remove')).toBe('basico');
    expect(effectivePlanLevel(StocksController, 'create')).toBe('basico');
    expect(effectivePlanLevel(StocksController, 'update')).toBe('basico');
    expect(effectivePlanLevel(StocksController, 'remove')).toBe('basico');
    expect(effectivePlanLevel(CategoriesController, 'create')).toBe('negocio');
    expect(effectivePlanLevel(BrandsController, 'create')).toBe('negocio');
    expect(effectivePlanLevel(TaxesController, 'create')).toBe('negocio');
    expect(effectivePlanLevel(SuppliersController, 'create')).toBe('negocio');
    expect(effectivePlanLevel(BatchesController, 'create')).toBe('negocio');
  });
});
