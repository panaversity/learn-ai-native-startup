// Step 37: usage records, append-only, one per accepted result, with an idempotency
// key so a retry of the same report finds the first row instead of billing again.
// The company comes from the caller; a row never carries a company chosen by input.

import type { Currency } from "../core/money.js";

export type UsageRecord = {
  id: string;
  companyId: string;
  customerId: string;
  acceptedResultId: string;
  idempotencyKey: string;
  metric: string;
  quantity: bigint;
  /** The price in force when the result was accepted, in minor units, with its currency. */
  unitPriceMinor: bigint;
  currency: Currency;
  acceptedBy: string;
  acceptedAt: string;
  recordedAt: string;
  gatewayEventId: string;
  gatewayRecordedAt: string;
};

export interface UsageStore {
  /** Claims the key once: true for the first caller, false for every retry. */
  claim(key: string): Promise<boolean>;
  byKey(key: string): Promise<UsageRecord | undefined>;
  append(record: UsageRecord): Promise<void>;
  /** The tenant filter: a company reads only its own rows (forced RLS in Neon). */
  forCompany(companyId: string): Promise<UsageRecord[]>;
}

export function memoryUsageStore(): UsageStore {
  const rows = new Map<string, UsageRecord>();
  const claimed = new Set<string>();
  return {
    async claim(key) {
      if (claimed.has(key)) return false;
      claimed.add(key);
      return true;
    },
    async byKey(key) {
      const row = rows.get(key);
      return row ? structuredClone(row) : undefined;
    },
    async append(record) {
      if (rows.has(record.idempotencyKey)) throw new Error("One usage row per idempotency key.");
      rows.set(record.idempotencyKey, structuredClone(record));
    },
    async forCompany(companyId) {
      return [...rows.values()].filter((row) => row.companyId === companyId).map((row) => structuredClone(row));
    },
  };
}

/** One key per accepted result per company: every retry of the same report carries it. */
export function usageIdempotencyKey(companyId: string, acceptedResultId: string): string {
  return `accepted-result:${companyId}:${acceptedResultId}`;
}
