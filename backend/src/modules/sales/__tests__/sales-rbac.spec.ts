import { ROLE_LEVEL } from '../../../common/decorators/min-level.decorator';
import { SalesController } from '../sales.controller';
import { MIN_ORG_LEVEL_KEY } from '../../../common/decorators/min-level.decorator';

describe('SalesController RBAC', () => {
  it('restricts annul to manager+', () => {
    const level = Reflect.getMetadata(
      MIN_ORG_LEVEL_KEY,
      SalesController.prototype.annul,
    );
    expect(level).toBe(ROLE_LEVEL.manager);
  });

  it('restricts delete to executive', () => {
    const level = Reflect.getMetadata(
      MIN_ORG_LEVEL_KEY,
      SalesController.prototype.remove,
    );
    expect(level).toBe(ROLE_LEVEL.executive);
  });

  it('keeps create available to employees', () => {
    const classLevel = Reflect.getMetadata(MIN_ORG_LEVEL_KEY, SalesController);
    expect(classLevel).toBe(ROLE_LEVEL.employee);
  });
});
