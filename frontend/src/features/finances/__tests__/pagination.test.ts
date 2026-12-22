import { describe, expect, it, vi } from 'vitest';
import { fetchAllPages } from '../lib/pagination';

describe('fetchAllPages', () => {
  it('loads remaining pages after the first response', async () => {
    const loadPage = vi.fn(async (page: number) => ({
      data: [`p${page}`],
      total: 3,
      page,
      limit: 1,
    }));
    await expect(fetchAllPages(loadPage, 1)).resolves.toEqual(['p1', 'p2', 'p3']);
    expect(loadPage).toHaveBeenCalledTimes(3);
  });
});
