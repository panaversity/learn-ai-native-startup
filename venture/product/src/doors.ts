// Why: one place that connects the governed door to our database, the books and the receipts.
import { database, type Db } from "./db.ts";
import { Door } from "./dsor/door.ts";
import { QuickBooksLedger } from "./dsor/quickbooks/ledger.ts";
import { NativeNeonLedger } from "./dsor/native-neon.ts";
import type { LedgerPort } from "./dsor/port.ts";
import { hasFile, hasReceipt } from "./receipts.ts";
import { admittedRules, type Rule } from "./rules/rules.ts";

const DAY_MS = 86_400_000;
export const WAITS = { approvalMs: 7 * DAY_MS, reminderMs: 2 * DAY_MS, retryMs: 5_000 };

export function openDoor(env: Env, o: { rules?: Rule[]; ledger?: (db: Db) => LedgerPort; approvalMs?: number } = {}): Door {
  const db = database(env.DATABASE_URL);
  return new Door({
    db,
    ledgers: { "native-neon": o.ledger?.(db) ?? new NativeNeonLedger(db), "quickbooks-online": new QuickBooksLedger(db, env) },
    rules: o.rules ?? admittedRules(),
    hasReceipt: (caller, sha256) => hasReceipt(env.RECEIPTS, caller.companyId, sha256),
    hasFile: (caller, sha256) => hasFile(env.RECEIPTS, caller.companyId, sha256),
    now: Date.now,
    approvalMs: o.approvalMs ?? WAITS.approvalMs,
  });
}
