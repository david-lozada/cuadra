import type { QueryClient } from '@tanstack/react-query';

const COMPANY_SCOPED_QUERY_PREFIXES = [
  'sales',
  'stocks',
  'products',
  'cashRegisters',
  'my-active-session',
  'dashboard-analytics',
  'dashboard-sales-analytics',
  'dashboard-overview',
  'stock-alerts',
  'nav-badges',
  'batches',
  'reports',
] as const;

export async function invalidateCompanyScopedQueries(queryClient: QueryClient) {
  await Promise.all(
    COMPANY_SCOPED_QUERY_PREFIXES.map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );
  await queryClient.invalidateQueries();
}
