export type SupportAccessDuration = '1h' | '4h' | '24h';

export interface SupportAccessHistoryItem {
  id: string;
  startedAt: string;
  endedAt: string | null;
  expiresAt: string;
  reason: string | null;
  admin: { id: string; name: string; email: string };
}

export interface SupportAccessStatus {
  active: boolean;
  expiresAt: string | null;
  grantId: string | null;
  history: SupportAccessHistoryItem[];
}

export interface ActiveSupportGrant {
  grantId: string;
  userId: string;
  organizationId: string;
  expiresAt: string;
  userName: string;
  organizationName: string;
}

export interface ImpersonationStartResponse {
  accessToken: string;
  expiresIn: number;
  expiresAt: string;
  sessionId: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    userName: string;
    email: string;
    role?: { id: string; name: string; slug: string };
    kind?: 'tenant' | 'platform';
    isActive: boolean;
    mustChangePassword: boolean;
  };
  organization: {
    id: string;
    name: string;
    slug: string;
    plan: { name: string; label: string; features: string } | null;
    subscriptionStatus: string;
    subscriptionExpiresAt: string | null;
    role?: string;
  };
  impersonation: {
    sessionId: string;
    impersonatedBy: string;
    targetName: string;
    organizationName: string;
    expiresAt: string;
  };
}
