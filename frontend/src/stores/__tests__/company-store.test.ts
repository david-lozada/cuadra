import { beforeEach, describe, expect, it } from 'vitest';
import { useCompanyStore } from '@/stores/company-store';

describe('company store', () => {
  beforeEach(() => {
    localStorage.clear();
    useCompanyStore.getState().reset();
  });

  it('persists the active company id for the x-company-id header', () => {
    useCompanyStore.getState().setCompanies([
      { id: 'co-a', name: 'A', taxId: 'J-1', isDefault: true },
      { id: 'co-b', name: 'B', taxId: 'J-2', isDefault: false },
    ]);
    expect(useCompanyStore.getState().currentCompanyId).toBe('co-a');
    useCompanyStore.getState().setCurrentCompanyId('co-b');
    expect(localStorage.getItem('currentCompanyId')).toBe('co-b');
  });
});
