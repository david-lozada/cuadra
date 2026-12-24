import { localDb } from '@/lib/sync/db';
import { syncEngine } from '@/lib/sync/sync-engine';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isServerSaleId(id: string | undefined | null): boolean {
  return !!id && UUID_RE.test(id);
}

async function lookupLocalSaleId(opts: {
  saleId?: string;
  saleCode?: string;
  clientMutationId?: string;
}): Promise<string | null> {
  if (isServerSaleId(opts.saleId)) return opts.saleId ?? null;

  const sales = await localDb.sales.toArray();
  const match = sales.find((sale) => {
    if (opts.clientMutationId && sale.clientMutationId === opts.clientMutationId) {
      return true;
    }
    if (opts.saleId && (sale.localId === opts.saleId || sale.clientMutationId === opts.saleId)) {
      return true;
    }
    const data = sale.data as { code?: string } | undefined;
    return !!opts.saleCode && data?.code === opts.saleCode;
  });

  return isServerSaleId(match?.localId) ? (match?.localId ?? null) : null;
}

export async function resolveShareableSaleId(opts: {
  saleId?: string;
  saleCode?: string;
  clientMutationId?: string;
}): Promise<string | null> {
  const existing = await lookupLocalSaleId(opts);
  if (existing) return existing;
  if (isServerSaleId(opts.saleId)) return opts.saleId ?? null;

  try {
    await syncEngine.push();
  } catch {
    return lookupLocalSaleId(opts);
  }
  return lookupLocalSaleId(opts);
}
