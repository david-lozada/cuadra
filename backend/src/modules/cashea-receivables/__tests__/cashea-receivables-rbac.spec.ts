import { ROLE_LEVEL } from '../../../common/decorators/min-level.decorator';
import { CasheaReceivablesController } from '../cashea-receivables.controller';
import { MIN_ORG_LEVEL_KEY } from '../../../common/decorators/min-level.decorator';

describe('CasheaReceivablesController RBAC', () => {
  it('restricts list and settle to manager+', () => {
    const classLevel = Reflect.getMetadata(
      MIN_ORG_LEVEL_KEY,
      CasheaReceivablesController,
    );
    expect(classLevel).toBe(ROLE_LEVEL.manager);
  });
});
