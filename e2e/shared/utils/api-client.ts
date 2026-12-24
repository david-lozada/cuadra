import { E2E_API_URL } from '../../fixtures/env';

interface RequestOptions {
  token?: string;
  body?: unknown;
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
}

async function request(path: string, options: RequestOptions = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const normalized = path.startsWith('/api') ? path.slice(4) : path;
  const res = await fetch(`${E2E_API_URL}${normalized.startsWith('/') ? normalized : `/${normalized}`}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  return res.json();
}

function login(email: string, password: string) {
  return request('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export const apiClient = { request, login };
