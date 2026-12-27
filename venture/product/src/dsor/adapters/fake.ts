import type { Caller } from "../../core/context.js";
import type { AccountRow, EntryInput, LedgerPort, PostedEntry, TransactionRow } from "../port.js";

export type FakeSeed = { accounts: AccountRow[]; transactions: TransactionRow[] };

/**
 * The in-memory adapter: it applies the same tenant rule as the SQL one (filter by
 * the caller's company) and remembers what it posted, so the contract tests can
 * check both adapters the same way.
 */
export function fakeAdapter(seed: FakeSeed, afterPost?: () => void): LedgerPort & { postedEntries(): PostedEntry[] } {
  const posted: PostedEntry[] = [];
  const byKey = new Map<string, string[]>();
  let nextId = 0;

  return {
    async listAccounts(ctx: Caller): Promise<AccountRow[]> {
      return seed.accounts.filter((row) => row.companyId === ctx.companyId);
    },

    async listTransactions(ctx: Caller, period: string): Promise<TransactionRow[]> {
      const seeded = seed.transactions.filter((row) => row.companyId === ctx.companyId && row.date.startsWith(period));
      const written = posted
        .filter((row) => row.companyId === ctx.companyId && row.date.startsWith(period))
        .map((row) => ({
          companyId: row.companyId,
          id: row.id,
          date: row.date,
          description: row.description,
          amountMinor: row.amountMinor,
          currency: row.currency,
        }));
      return [...seeded, ...written];
    },

    async postEntries(ctx: Caller, entries: EntryInput[], idempotencyKey: string): Promise<{ postedIds: string[] }> {
      const key = `${ctx.companyId}:${idempotencyKey}`;
      const done = byKey.get(key);
      if (done) return { postedIds: done };
      const ids = entries.map((entry) => {
        const id = `${ctx.companyId}-entry-${++nextId}`;
        posted.push({ ...entry, id, companyId: ctx.companyId });
        return id;
      });
      byKey.set(key, ids);
      afterPost?.(); // the side effect happened; the reply may still be lost
      return { postedIds: ids };
    },

    async attachDocument(): Promise<void> {
      // Nothing to store in memory; the contract does not depend on it.
    },

    async closePeriod(): Promise<void> {
      // Nothing to store in memory; the contract does not depend on it.
    },

    postedEntries(): PostedEntry[] {
      return [...posted];
    },
  };
}
