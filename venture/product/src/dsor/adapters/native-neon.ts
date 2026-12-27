import type { Caller } from "../../core/context.js";
import type { AccountRow, EntryInput, LedgerPort, TransactionRow } from "../port.js";

/**
 * The shape of a Neon transaction: the company is set with set_config before any
 * query, so forced row-level security applies to every statement inside.
 */
export interface SqlQuery {
  query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

export interface SqlClient {
  transaction<T>(companyId: string, fn: (query: SqlQuery) => Promise<T>): Promise<T>;
}

function nextMonth(period: string): string {
  const [year, month] = period.split("-").map(Number);
  if (!year || !month) throw new Error(`Bad period: ${period}`);
  return month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
}

/**
 * The adapter for our own records in Neon. It never takes a query's company from
 * anything but the caller: `client.transaction` sets app.company_id first.
 */
export function nativeNeonAdapter(client: SqlClient): LedgerPort {
  return {
    async listAccounts(ctx: Caller): Promise<AccountRow[]> {
      return client.transaction(ctx.companyId, async (query) => {
        const { rows } = await query.query("select company_id, code, name from accounts order by code");
        return rows.map((row) => ({ companyId: String(row.company_id), code: String(row.code), name: String(row.name) }));
      });
    },

    async listTransactions(ctx: Caller, period: string): Promise<TransactionRow[]> {
      return client.transaction(ctx.companyId, async (query) => {
        const { rows } = await query.query(
          "select company_id, id, date, description, amount_minor, currency from transactions where date >= $1 and date < $2 order by date, id",
          [`${period}-01`, `${nextMonth(period)}-01`],
        );
        return rows.map((row) => ({
          companyId: String(row.company_id),
          id: String(row.id),
          date: String(row.date).slice(0, 10),
          description: String(row.description),
          amountMinor: BigInt(String(row.amount_minor)),
          currency: String(row.currency),
        }));
      });
    },

    async postEntries(ctx: Caller, entries: EntryInput[], idempotencyKey: string): Promise<{ postedIds: string[] }> {
      return client.transaction(ctx.companyId, async (query) => {
        const postedIds: string[] = [];
        for (const entry of entries) {
          // The idempotency table's unique key (company_id, idempotency_key, entry) makes a
          // repeat insert a no-op; the returned id is the same row.
          const { rows } = await query.query(
            `insert into entries (company_id, date, description, amount_minor, currency, category, idempotency_key)
             values ($1, $2, $3, $4, $5, $6, $7)
             on conflict (company_id, idempotency_key, date, description, amount_minor) do update
               set description = excluded.description
             returning id`,
            [ctx.companyId, entry.date, entry.description, entry.amountMinor.toString(), entry.currency, entry.category, idempotencyKey],
          );
          postedIds.push(String(rows[0]?.id));
        }
        return { postedIds };
      });
    },

    async attachDocument(ctx: Caller, document: { id: string; sha256: string }): Promise<void> {
      await client.transaction(ctx.companyId, async (query) => {
        await query.query("insert into documents (company_id, id, sha256) values ($1, $2, $3) on conflict (company_id, id) do nothing", [
          ctx.companyId,
          document.id,
          document.sha256,
        ]);
      });
    },

    async closePeriod(ctx: Caller, period: string): Promise<void> {
      await client.transaction(ctx.companyId, async (query) => {
        await query.query("update periods set closed = true where company_id = $1 and period = $2", [ctx.companyId, period]);
      });
    },
  };
}
