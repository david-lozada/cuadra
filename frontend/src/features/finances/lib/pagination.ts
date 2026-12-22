export interface PageResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export async function fetchAllPages<T>(
  loadPage: (page: number, limit: number) => Promise<PageResult<T>>,
  limit = 100,
): Promise<T[]> {
  const first = await loadPage(1, limit);
  const totalPages = Math.max(1, Math.ceil((first.total || first.data.length) / (first.limit || limit)));
  if (totalPages === 1) return [...first.data];

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) => loadPage(index + 2, limit)),
  );
  return [first, ...rest].flatMap((page) => page.data);
}
