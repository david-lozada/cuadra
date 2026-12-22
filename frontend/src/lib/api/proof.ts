import { env } from '@/config/env';

const API_URL = env.NEXT_PUBLIC_API_URL;

function proofFilename(path: string): string | null {
  try {
    const pathname = /^https?:\/\//i.test(path)
      ? new URL(path).pathname
      : path;
    const match = pathname.match(/\/(?:api\/)?uploads\/([^/?#]+)$/);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export function isDirectlyOpenableProofUrl(path: string): boolean {
  if (!/^https?:\/\//i.test(path)) return false;
  return proofFilename(path) === null;
}

export function resolveProofFetchUrl(
  path: string,
  apiUrl: string = API_URL,
): string {
  const filename = proofFilename(path) ?? path.split('/').pop() ?? path;
  return `${apiUrl.replace(/\/$/, '')}/uploads/${filename}`;
}

export async function openProof(path: string): Promise<void> {
  if (isDirectlyOpenableProofUrl(path)) {
    window.open(path, '_blank', 'noopener,noreferrer');
    return;
  }

  const headers: Record<string, string> = {};
  const token = localStorage.getItem('accessToken');
  const orgId = localStorage.getItem('currentOrgId');
  if (token) headers.Authorization = `Bearer ${token}`;
  if (orgId) headers['x-organization-id'] = orgId;
  const companyId = localStorage.getItem('currentCompanyId');
  if (companyId) headers['x-company-id'] = companyId;

  const response = await fetch(resolveProofFetchUrl(path), { headers });
  if (!response.ok) {
    throw new Error('Failed to open proof');
  }

  const blob = await response.blob();
  const blobUrl = URL.createObjectURL(blob);
  window.open(blobUrl, '_blank', 'noopener,noreferrer');
}
