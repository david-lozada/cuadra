export interface OrgSwitchRequest {
  headers: Record<string, string | string[] | undefined>;
  cookies?: Record<string, string | undefined>;
}

export interface RequestedOrganization {
  organizationId?: string;
  /** True when the client asked to switch via header or cookie. */
  explicit: boolean;
}

function firstHeaderValue(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0]?.trim() || undefined;
  if (typeof value === 'string' && value.trim()) return value.trim();
  return undefined;
}

/**
 * Header wins over cookie. JWT org is applied by the caller when neither
 * explicit switch is present.
 */
export function readExplicitOrganizationId(
  req: OrgSwitchRequest,
): RequestedOrganization {
  const header = firstHeaderValue(req.headers['x-organization-id']);
  if (header) {
    return { organizationId: header, explicit: true };
  }
  const cookie = req.cookies?.['organization_id'];
  if (typeof cookie === 'string' && cookie.trim()) {
    return { organizationId: cookie.trim(), explicit: true };
  }
  return { explicit: false };
}
