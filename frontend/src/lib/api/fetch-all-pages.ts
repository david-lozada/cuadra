import apiClient from '@/lib/api/api-client';

interface PageResponse<T> {
  data: T[];
  meta?: { total?: number; totalPages?: number };
}

export async function fetchAllPages<T>(
  path: string,
  params: Record<string, string | number | boolean> = {},
  limit = 100,
): Promise<T[]> {
  const items: T[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const response = await apiClient.get<PageResponse<T>>(path, {
      params: { ...params, page, limit },
    });
    const batch = response.data.data ?? [];
    items.push(...batch);
    const total = response.data.meta?.total ?? items.length;
    totalPages = response.data.meta?.totalPages ?? Math.max(1, Math.ceil(total / limit));
    if (batch.length === 0) break;
    page += 1;
  } while (page <= totalPages);

  return items;
}
