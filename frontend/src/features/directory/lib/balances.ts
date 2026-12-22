export interface PartyBalance {
  count: number;
  balance: number;
}

export function aggregatePartyBalances(
  rows: Array<{ partyId: string | null; balance: number; status: number }>,
): Map<string, PartyBalance> {
  const map = new Map<string, PartyBalance>();
  for (const row of rows) {
    if (!row.partyId || row.status !== 0 || row.balance <= 0) continue;
    const current = map.get(row.partyId) ?? { count: 0, balance: 0 };
    current.count += 1;
    current.balance += row.balance;
    map.set(row.partyId, current);
  }
  return map;
}

export function sumBalances(map: Map<string, PartyBalance>): number {
  let total = 0;
  for (const value of map.values()) total += value.balance;
  return total;
}
