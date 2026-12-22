import { describe, expect, it } from 'vitest';
import { canAssignRole, canManageOrgMember } from '../roles';

describe('canAssignRole peer executive', () => {
  it('lets an executive assign executive, manager, and employee', () => {
    expect(canAssignRole('executive', 'executive')).toBe(true);
    expect(canAssignRole('executive', 'manager')).toBe(true);
    expect(canAssignRole('executive', 'employee')).toBe(true);
    expect(canAssignRole('executive', 'master')).toBe(false);
  });

  it('keeps a manager limited to employee', () => {
    expect(canAssignRole('manager', 'employee')).toBe(true);
    expect(canAssignRole('manager', 'manager')).toBe(false);
    expect(canManageOrgMember('manager', 'manager')).toBe(false);
    expect(canManageOrgMember('manager', 'employee')).toBe(true);
  });
});
