import type { APIRequestContext } from '@playwright/test';
import { E2E_API_URL } from './env';

export interface LoginResult {
  accessToken: string;
  orgToken?: string;
  userId?: string;
  orgId?: string;
  email?: string;
  password?: string;
}

function decodeJwt(token: string): Record<string, unknown> {
  const payload = token.split('.')[1];
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
}

async function parseBody(res: { json: () => Promise<unknown>; text: () => Promise<string> }) {
  try {
    return await res.json();
  } catch {
    return { raw: await res.text() };
  }
}

export async function apiLogin(
  request: APIRequestContext,
  email: string,
  password: string,
  selectOrg = true,
): Promise<LoginResult> {
  let res = await request.post(`${E2E_API_URL}/auth/login`, {
    data: { email, password },
  });
  let body = (await parseBody(res)) as {
    data?: { accessToken?: string; organizations?: { id: string }[] };
  };
  let retries = 0;
  while (res.status() === 429 && retries < 5) {
    await new Promise((resolve) => setTimeout(resolve, 15_000));
    res = await request.post(`${E2E_API_URL}/auth/login`, {
      data: { email, password },
    });
    body = (await parseBody(res)) as typeof body;
    retries += 1;
  }
  if (!res.ok() || !body.data?.accessToken) {
    throw new Error(`Login failed (${res.status()}): ${JSON.stringify(body)}`);
  }

  const accessToken = body.data.accessToken;
  const payload = decodeJwt(accessToken);
  let orgToken: string | undefined;
  let orgId = payload.orgId as string | undefined;
  const orgs = body.data.organizations ?? [];

  if (selectOrg && orgs.length > 0) {
    orgId = orgs[0].id;
    const selRes = await request.post(`${E2E_API_URL}/auth/select-org`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      data: { organizationId: orgId },
    });
    const selBody = (await parseBody(selRes)) as { data?: { accessToken?: string } };
    if (!selRes.ok() || !selBody.data?.accessToken) {
      throw new Error(`select-org failed (${selRes.status()}): ${JSON.stringify(selBody)}`);
    }
    orgToken = selBody.data.accessToken;
  }

  return {
    accessToken,
    orgToken,
    userId: payload.sub as string | undefined,
    orgId,
  };
}

export async function apiGet<T>(
  request: APIRequestContext,
  path: string,
  token: string,
): Promise<T> {
  const res = await request.get(`${E2E_API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = (await parseBody(res)) as { data?: T };
  if (!res.ok()) {
    throw new Error(`GET ${path} failed (${res.status()}): ${JSON.stringify(body)}`);
  }
  return (body.data ?? body) as T;
}

export async function apiSend<T>(
  request: APIRequestContext,
  method: 'POST' | 'PATCH' | 'DELETE',
  path: string,
  token: string,
  data?: unknown,
): Promise<T> {
  const res = await request.fetch(`${E2E_API_URL}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    data,
  });
  const body = (await parseBody(res)) as { data?: T };
  if (!res.ok()) {
    throw new Error(`${method} ${path} failed (${res.status()}): ${JSON.stringify(body)}`);
  }
  return (body.data ?? body) as T;
}

export async function getRolesMap(
  request: APIRequestContext,
  token: string,
): Promise<Record<string, string>> {
  const data = await apiGet<Array<{ id: string; slug: string }> | { items?: Array<{ id: string; slug: string }> }>(
    request,
    '/roles?limit=100',
    token,
  );
  const rows = Array.isArray(data) ? data : (data.items ?? []);
  const map: Record<string, string> = {};
  for (const role of rows) {
    map[role.slug] = role.id;
  }
  return map;
}
