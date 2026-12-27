import { describe, expect, it } from "vitest";
import type { Caller } from "../core/context.js";
import type { LedgerPort } from "./port.js";

/**
 * The contract every adapter must pass, so a later adapter (QuickBooks, Xero)
 * cannot quietly behave differently from the fake or the Neon one.
 */
export function runPortContract(name: string, make: () => LedgerPort): void {
  const callerA: Caller = { userId: "user-a", companyId: "company-a", role: "owner" };
  const callerB: Caller = { userId: "user-b", companyId: "company-b", role: "owner" };
  const entry = { date: "2026-11-02", description: "FLOUR", amountMinor: 425_010n, currency: "PKR", category: "5100" };

  describe(`port contract: ${name}`, () => {
    it("never returns another company's rows", async () => {
      const port = make();
      await port.postEntries(callerA, [entry], "contract-a");
      await port.postEntries(callerB, [{ ...entry, description: "SECRET B" }], "contract-b");
      const rowsA = await port.listTransactions(callerA, "2026-11");
      expect(rowsA.length).toBeGreaterThan(0);
      expect(rowsA.every((row) => row.companyId === "company-a")).toBe(true);
      expect(rowsA.some((row) => row.description === "SECRET B")).toBe(false);
    });

    it("posts once for one idempotency key", async () => {
      const port = make();
      const first = await port.postEntries(callerA, [entry], "contract-k");
      const second = await port.postEntries(callerA, [entry], "contract-k");
      expect(second.postedIds).toEqual(first.postedIds);
    });

    it("keeps the exact amount and its currency", async () => {
      const port = make();
      await port.postEntries(callerA, [entry], "contract-m");
      const rows = await port.listTransactions(callerA, "2026-11");
      expect(rows[0]?.amountMinor).toBe(425_010n);
      expect(rows[0]?.currency).toBe("PKR");
    });
  });
}
