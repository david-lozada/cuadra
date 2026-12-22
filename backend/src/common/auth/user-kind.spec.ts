import { ForbiddenException } from '@nestjs/common';
import {
  assertNotPlatformUser,
  assertPlatformStaffRole,
  assertTenantOrgRole,
  isPlatformRoleSlug,
} from './user-kind';

describe('user-kind', () => {
  it('recognizes platform role slugs', () => {
    expect(isPlatformRoleSlug('master')).toBe(true);
    expect(isPlatformRoleSlug('admin')).toBe(true);
    expect(isPlatformRoleSlug('support')).toBe(true);
    expect(isPlatformRoleSlug('executive')).toBe(false);
  });

  it('rejects platform roles on tenant memberships', () => {
    expect(() =>
      assertTenantOrgRole({ type: 'system', slug: 'admin' }),
    ).toThrow(ForbiddenException);
  });

  it('requires a platform system role for staff', () => {
    expect(() =>
      assertPlatformStaffRole({ type: 'org', slug: 'executive' }),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertPlatformStaffRole({ type: 'system', slug: 'support' }),
    ).not.toThrow();
  });

  it('rejects attaching platform users to organizations', () => {
    expect(() =>
      assertNotPlatformUser({ kind: 'platform', role: { slug: 'master' } }),
    ).toThrow(ForbiddenException);
  });
});
