// Step 30: receipt files in R2 live under the company's own prefix, and a read is
// built from the caller's company - so one company's request can never name another's key.

import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";

export function receiptPrefix(companyId: string): string {
  return `org:${companyId}/receipts/`;
}

export function receiptKey(companyId: string, id: string): string {
  if (!/^[A-Za-z0-9._-]{1,80}$/.test(id)) throw new Refused("bad-receipt-id", "A receipt id is letters, digits, dot, dash or underscore.");
  return `${receiptPrefix(companyId)}${id}`;
}

export interface ReceiptBucket {
  get(key: string): Promise<string | undefined>;
  list(prefix: string): Promise<string[]>;
}

export function memoryReceiptBucket(seed: Record<string, string> = {}): ReceiptBucket & { objects: Map<string, string> } {
  const objects = new Map(Object.entries(seed));
  return {
    objects,
    async get(key) {
      return objects.get(key);
    },
    async list(prefix) {
      return [...objects.keys()].filter((key) => key.startsWith(prefix));
    },
  };
}

/** Only the caller's prefix is ever queried, so another company's receipt is not even addressed. */
export async function readReceipt(caller: Caller, id: string, bucket: ReceiptBucket): Promise<string> {
  const content = await bucket.get(receiptKey(caller.companyId, id));
  if (content === undefined) throw new Refused("not-found", "No such receipt for your company.");
  return content;
}
