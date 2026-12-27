import type { Caller } from "../core/context.js";

export type AccountRow = { companyId: string; code: string; name: string };
export type TransactionRow = {
  companyId: string;
  id: string;
  date: string;
  description: string;
  amountMinor: bigint;
  currency: string;
};
export type EntryInput = {
  date: string;
  description: string;
  amountMinor: bigint;
  currency: string;
  category: string;
};
export type PostedEntry = EntryInput & { id: string; companyId: string };

/**
 * The door's port to the customer's records (for Ledger Desk, the books).
 * Every method takes the tenant context from the verified caller, so an adapter
 * can only ever reach the signed-in company's records.
 */
export interface LedgerPort {
  listAccounts(ctx: Caller): Promise<AccountRow[]>;
  listTransactions(ctx: Caller, period: string): Promise<TransactionRow[]>;
  postEntries(ctx: Caller, entries: EntryInput[], idempotencyKey: string): Promise<{ postedIds: string[] }>;
  attachDocument(ctx: Caller, document: { id: string; sha256: string }): Promise<void>;
  closePeriod(ctx: Caller, period: string): Promise<void>;
}
