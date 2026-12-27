// Step 38: the real dashboard data adapter. Every read goes through the caller's
// own authority - the door for the books, the case file for its records, the usage
// store for cost - and the company always comes from the verified caller, never
// from the model or tool input. A source that does not exist yet says so.

import type { Caller } from "../core/context.js";
import type { CaseFile } from "../casefile/case-file.js";
import type { Door } from "../dsor/door.js";
import type { TransactionRow } from "../dsor/port.js";
import type { UsageRow, UsageStore } from "../usage/usage.js";
import type { DashboardData } from "./service.js";
import type { MonthlyCost, SupplierSpend } from "./types.js";

export type LedgerDashboardDeps = {
  caseFile: CaseFile;
  door: Door;
  now: () => Date;
  /** The usage store. Without it, cost is honestly reported as not available. */
  usage?: Pick<UsageStore, "forCompany">;
};

/** Exact decimal dollars from integer micro-USD: no float touches the figure. */
export function usdFromMicro(micro: number): string {
  const sign = micro < 0 ? "-" : "";
  const abs = Math.abs(micro);
  return `${sign}${Math.floor(abs / 1_000_000)}.${String(abs % 1_000_000).padStart(6, "0")}`;
}

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Builds the monthly cost from usage rows: exact sums, one currency (USD), no guessed numbers. */
export function costFromUsage(rows: UsageRow[], now: Date): MonthlyCost {
  const thisKey = monthKey(now);
  const lastKey = monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)));
  let thisMonth = 0;
  let lastMonth = 0;
  const weeks = [0, 0, 0, 0]; // three weeks ago .. this week
  for (const row of rows) {
    const at = new Date(row.at);
    const key = monthKey(at);
    if (key === thisKey) thisMonth += row.costMicroUsd;
    else if (key === lastKey) lastMonth += row.costMicroUsd;
    const weeksAgo = Math.floor((now.getTime() - at.getTime()) / (7 * 86_400_000));
    if (weeksAgo >= 0 && weeksAgo <= 3) weeks[3 - weeksAgo] += row.costMicroUsd;
  }
  const labels = ["3 weeks ago", "2 weeks ago", "Last week", "This week"];
  return {
    currency: "USD",
    thisMonth: usdFromMicro(thisMonth),
    lastMonth: usdFromMicro(lastMonth),
    delta: usdFromMicro(thisMonth - lastMonth),
    jobs: rows.length,
    series: weeks.map((value, index) => ({ label: labels[index]!, value })),
  };
}

/**
 * Supplier spend from the company's own book entries for a period. Only money out
 * (positive minor units: a credit is negative and is not spend) is counted, and
 * each supplier's total stays inside one currency - two currencies are never summed.
 */
export function spendFromTransactions(rows: TransactionRow[]): SupplierSpend {
  const groups = new Map<string, { supplier: string; currency: string; minor: bigint }>();
  for (const row of rows) {
    if (row.amountMinor <= 0n) continue;
    const key = `${row.description}\u0000${row.currency}`;
    const group = groups.get(key) ?? { supplier: row.description, currency: row.currency, minor: 0n };
    group.minor += row.amountMinor;
    groups.set(key, group);
  }
  const currencies = new Set([...groups.values()].map((group) => group.currency));
  const rowsOut = [...groups.values()]
    .sort((a, b) => (a.minor === b.minor ? 0 : a.minor > b.minor ? -1 : 1))
    .map((group) => ({
      supplier: currencies.size > 1 ? `${group.supplier} (${group.currency})` : group.supplier,
      amount: `${group.minor / 100n}.${(group.minor % 100n).toString().padStart(2, "0")}`,
    }));
  return { currency: currencies.size === 0 ? "none" : currencies.size === 1 ? [...currencies][0]! : "mixed, each row labelled", rows: rowsOut };
}

/** The product's real data port: the door, the case file and the usage store, as the caller. */
export function ledgerDashboardData(deps: LedgerDashboardDeps): DashboardData {
  return {
    closeStatus: (caller: Caller, period: string) => deps.caseFile.status(caller, period),
    openQuestions: (caller: Caller) => deps.caseFile.openQuestions(caller),
    async monthlyCost(caller: Caller) {
      if (!deps.usage) return null; // not configured: the part says "not available"
      const rows = await deps.usage.forCompany(caller.companyId);
      return costFromUsage(rows, deps.now());
    },
    async spendBySupplier(caller: Caller, period: string) {
      // The door re-checks the caller's role and reads only their company's books.
      const rows = await deps.door.readTransactions(caller, period);
      return spendFromTransactions(rows);
    },
  };
}
