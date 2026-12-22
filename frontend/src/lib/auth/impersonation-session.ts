const BACKUP_KEY = 'impersonationBackup';
const META_KEY = 'impersonationMeta';

export interface ImpersonationMeta {
  sessionId: string;
  targetName: string;
  organizationName: string;
  expiresAt: string;
}

export interface ImpersonationBackup {
  accessToken: string | null;
  refreshToken: string | null;
  user: string | null;
  currentOrgId: string | null;
  currentOrg: string | null;
}

export function readImpersonationMeta(): ImpersonationMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(META_KEY);
    return raw ? (JSON.parse(raw) as ImpersonationMeta) : null;
  } catch {
    return null;
  }
}

export function isImpersonating(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(readImpersonationMeta() && localStorage.getItem(BACKUP_KEY));
}

export function saveImpersonationBackup(): void {
  const backup: ImpersonationBackup = {
    accessToken: localStorage.getItem('accessToken'),
    refreshToken: localStorage.getItem('refreshToken'),
    user: localStorage.getItem('user'),
    currentOrgId: localStorage.getItem('currentOrgId'),
    currentOrg: localStorage.getItem('currentOrg'),
  };
  localStorage.setItem(BACKUP_KEY, JSON.stringify(backup));
}

export function writeImpersonationMeta(meta: ImpersonationMeta): void {
  localStorage.setItem(META_KEY, JSON.stringify(meta));
}

export function restoreImpersonationBackup(): boolean {
  try {
    const raw = localStorage.getItem(BACKUP_KEY);
    if (!raw) return false;
    const backup = JSON.parse(raw) as ImpersonationBackup;
    if (backup.accessToken) localStorage.setItem('accessToken', backup.accessToken);
    else localStorage.removeItem('accessToken');
    if (backup.refreshToken) localStorage.setItem('refreshToken', backup.refreshToken);
    else localStorage.removeItem('refreshToken');
    if (backup.user) localStorage.setItem('user', backup.user);
    else localStorage.removeItem('user');
    if (backup.currentOrgId) localStorage.setItem('currentOrgId', backup.currentOrgId);
    else localStorage.removeItem('currentOrgId');
    if (backup.currentOrg) localStorage.setItem('currentOrg', backup.currentOrg);
    else localStorage.removeItem('currentOrg');
    localStorage.removeItem(BACKUP_KEY);
    localStorage.removeItem(META_KEY);
    return true;
  } catch {
    localStorage.removeItem(BACKUP_KEY);
    localStorage.removeItem(META_KEY);
    return false;
  }
}

export function clearImpersonationState(): void {
  localStorage.removeItem(BACKUP_KEY);
  localStorage.removeItem(META_KEY);
}

export function openImpersonatedDashboard(): void {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- session switch requires a document navigation
  window.location.assign('/dashboard/');
}

export function applyImpersonationSession(input: {
  accessToken: string;
  user: unknown;
  organization: { id: string };
  meta: ImpersonationMeta;
}): void {
  saveImpersonationBackup();
  localStorage.setItem('accessToken', input.accessToken);
  localStorage.removeItem('refreshToken');
  localStorage.setItem('user', JSON.stringify(input.user));
  localStorage.setItem('currentOrgId', input.organization.id);
  localStorage.setItem('currentOrg', JSON.stringify(input.organization));
  writeImpersonationMeta(input.meta);
}
