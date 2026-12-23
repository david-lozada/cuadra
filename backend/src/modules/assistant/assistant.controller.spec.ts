import { Reflector } from '@nestjs/core';
import {
  MIN_ORG_LEVEL_KEY,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { AssistantController } from './assistant.controller';

describe('AssistantController RBAC', () => {
  const reflector = new Reflector();

  test('assistant endpoints require manager', () => {
    expect(Reflect.getMetadata(MIN_ORG_LEVEL_KEY, AssistantController)).toBe(
      ROLE_LEVEL.manager,
    );
    expect(
      reflector.getAllAndOverride<number>(MIN_ORG_LEVEL_KEY, [
        AssistantController.prototype.status,
        AssistantController,
      ]),
    ).toBe(ROLE_LEVEL.manager);
    expect(
      reflector.getAllAndOverride<number>(MIN_ORG_LEVEL_KEY, [
        AssistantController.prototype.latest,
        AssistantController,
      ]),
    ).toBe(ROLE_LEVEL.manager);
    expect(
      reflector.getAllAndOverride<number>(MIN_ORG_LEVEL_KEY, [
        AssistantController.prototype.send,
        AssistantController,
      ]),
    ).toBe(ROLE_LEVEL.manager);
  });
});
