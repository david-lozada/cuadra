import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PlanLevelGuard } from '../../../common/guards/plan-level.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { BatchesController } from '../../batches/batches.controller';
import { ProductsController } from '../products.controller';
import { StocksController } from '../../stocks/stocks.controller';
import { ContextService } from '../../tenant/context.service';

type ControllerClass = new (...args: never[]) => object;

function handlerContext(
  controller: ControllerClass,
  method: string,
  user: { role?: string; orgRole?: string; kind?: string },
) {
  const handler = (controller.prototype as Record<string, unknown>)[method];
  return {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  };
}

describe('Plan Básico product and inventory access', () => {
  const reflector = new Reflector();
  let planName: string | undefined;
  let planGuard: PlanLevelGuard;
  let rolesGuard: RolesGuard;

  beforeEach(() => {
    planName = 'basico';
    const context = {
      getCurrent: () =>
        planName ? { plan: { name: planName, features: [] } } : undefined,
    } as unknown as ContextService;
    planGuard = new PlanLevelGuard(reflector, context);
    rolesGuard = new RolesGuard(reflector);
  });

  it('lets a Básico executive create, edit, and deactivate products', () => {
    const user = { role: 'employee', orgRole: 'executive', kind: 'tenant' };
    for (const method of [
      'create',
      'bulkImport',
      'update',
      'remove',
    ] as const) {
      const ctx = handlerContext(ProductsController, method, user);
      expect(planGuard.canActivate(ctx as never)).toBe(true);
      expect(rolesGuard.canActivate(ctx as never)).toBe(true);
    }
  });

  it('lets a Básico executive create and edit basic inventory', () => {
    const user = { role: 'employee', orgRole: 'executive', kind: 'tenant' };
    for (const method of ['create', 'adjust', 'update', 'remove'] as const) {
      const ctx = handlerContext(StocksController, method, user);
      expect(planGuard.canActivate(ctx as never)).toBe(true);
      expect(rolesGuard.canActivate(ctx as never)).toBe(true);
    }
  });

  it('still rejects product and inventory writes for an employee on Básico', () => {
    const user = { role: 'employee', orgRole: 'employee', kind: 'tenant' };
    expect(() =>
      rolesGuard.canActivate(
        handlerContext(ProductsController, 'create', user) as never,
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      rolesGuard.canActivate(
        handlerContext(ProductsController, 'bulkImport', user) as never,
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      rolesGuard.canActivate(
        handlerContext(StocksController, 'update', user) as never,
      ),
    ).toThrow(ForbiddenException);
  });

  it('keeps batch writes on Negocio even for a Básico executive', () => {
    const user = { role: 'employee', orgRole: 'executive', kind: 'tenant' };
    expect(() =>
      planGuard.canActivate(
        handlerContext(BatchesController, 'create', user) as never,
      ),
    ).toThrow(ForbiddenException);

    planName = 'negocio';
    expect(
      planGuard.canActivate(
        handlerContext(BatchesController, 'create', user) as never,
      ),
    ).toBe(true);
  });
});
