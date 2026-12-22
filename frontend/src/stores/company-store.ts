import { create } from 'zustand';

export const COMPANY_ID_KEY = 'currentCompanyId';

export interface AccessibleCompany {
  id: string;
  name: string;
  taxId: string;
  isDefault: boolean;
}

interface CompanyState {
  companies: AccessibleCompany[];
  currentCompanyId: string;
  hydrated: boolean;
  setCompanies: (companies: AccessibleCompany[]) => void;
  setCurrentCompanyId: (companyId: string) => void;
  hydrateFromStorage: () => void;
  reset: () => void;
}

function readStoredCompanyId(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(COMPANY_ID_KEY) ?? '';
}

export function persistCompanyId(companyId: string) {
  if (typeof window === 'undefined') return;
  if (companyId) localStorage.setItem(COMPANY_ID_KEY, companyId);
  else localStorage.removeItem(COMPANY_ID_KEY);
}

export function getActiveCompanyId(): string {
  const fromStore = useCompanyStore.getState().currentCompanyId;
  if (fromStore) return fromStore;
  return readStoredCompanyId();
}

export const useCompanyStore = create<CompanyState>((set, get) => ({
  companies: [],
  currentCompanyId: '',
  hydrated: false,
  setCompanies: (companies) => {
    const stored = get().currentCompanyId || readStoredCompanyId();
    const next =
      companies.find((row) => row.id === stored)?.id ??
      companies.find((row) => row.isDefault)?.id ??
      companies[0]?.id ??
      '';
    persistCompanyId(next);
    set({ companies, currentCompanyId: next, hydrated: true });
  },
  setCurrentCompanyId: (companyId) => {
    persistCompanyId(companyId);
    set({ currentCompanyId: companyId });
  },
  hydrateFromStorage: () => {
    set({ currentCompanyId: readStoredCompanyId(), hydrated: true });
  },
  reset: () => {
    persistCompanyId('');
    set({ companies: [], currentCompanyId: '', hydrated: false });
  },
}));
