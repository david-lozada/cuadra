import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator';
import { PublicReceiptsController } from '../public-receipts.controller';
import { SalesController } from '../sales.controller';
import {
  MIN_ORG_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../../common/decorators/min-level.decorator';

describe('PublicReceiptsController', () => {
  it('exposes GET /public/receipts/:token without authentication', () => {
    const isPublic = Reflect.getMetadata(
      IS_PUBLIC_KEY,
      PublicReceiptsController,
    );
    expect(isPublic).toBe(true);
  });
});

describe('SalesController share token', () => {
  it('keeps share-token available to employees', () => {
    const classLevel = Reflect.getMetadata(MIN_ORG_LEVEL_KEY, SalesController);
    const methodLevel = Reflect.getMetadata(
      MIN_ORG_LEVEL_KEY,
      SalesController.prototype.shareToken,
    );
    expect(classLevel).toBe(ROLE_LEVEL.employee);
    expect(methodLevel).toBeUndefined();
  });
});
