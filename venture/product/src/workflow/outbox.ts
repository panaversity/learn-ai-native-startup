// The outbox: the event is written in the same transaction as the change, so
// neither happens without the other, and a consumer accepts each event once.

export type OutboxRow = { id: string; companyId: string; event: string; payload: unknown; consumedAt: string | null };

export interface OutboxStore {
  transaction<T>(fn: (tx: { insert(row: OutboxRow): Promise<void> }) => Promise<T>): Promise<T>;
  pending(companyId: string): Promise<OutboxRow[]>;
  markConsumed(id: string): Promise<void>;
}

export function memoryOutboxStore(): OutboxStore {
  const rows: OutboxRow[] = [];
  return {
    async transaction(fn) {
      const snapshot = rows.map((row) => ({ ...row }));
      try {
        return await fn({
          async insert(row) {
            rows.push(row);
          },
        });
      } catch (error) {
        rows.length = 0;
        rows.push(...snapshot);
        throw error;
      }
    },
    async pending(companyId) {
      return rows.filter((row) => row.companyId === companyId && row.consumedAt === null).map((row) => ({ ...row }));
    },
    async markConsumed(id) {
      const row = rows.find((r) => r.id === id);
      if (row) row.consumedAt = new Date().toISOString();
    },
  };
}

export async function writeWithOutbox<T>(store: OutboxStore, change: () => Promise<T>, row: OutboxRow): Promise<T> {
  return store.transaction(async (tx) => {
    const result = await change();
    await tx.insert(row);
    return result;
  });
}

/** Delivers the pending events for one company; a failed consumer leaves its event pending. */
export async function consumeOutbox(store: OutboxStore, companyId: string, consumer: (row: OutboxRow) => Promise<void>): Promise<number> {
  let handled = 0;
  for (const row of await store.pending(companyId)) {
    await consumer(row);
    await store.markConsumed(row.id);
    handled += 1;
  }
  return handled;
}
