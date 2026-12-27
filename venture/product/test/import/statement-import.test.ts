// Step 26: a pilot company's existing records come in through the governed door,
// validated as a whole, with their evidence.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { fakeAdapter } from "../../src/dsor/adapters/fake.js";
import { Door, memoryDoorStores } from "../../src/dsor/door.js";
import { importStatement } from "../../src/import/statement-import.js";

const ownerA: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };
const viewerA: Caller = { userId: "viewer-a", companyId: "company-a", role: "viewer" };
const FILE_HASH = "a".repeat(64);

function setup() {
  const events: string[] = [];
  const stores = memoryDoorStores(events);
  const port = fakeAdapter({ accounts: [], transactions: [] });
  const door = new Door({
    port,
    adapterFor: () => port,
    memberships: stores.memberships([
      { userId: "owner-a", companyId: "company-a", role: "owner" },
      { userId: "viewer-a", companyId: "company-a", role: "viewer" },
    ]),
    rules: stores.rules({ approvalThresholdMinor: 10_000_000n }),
    approvals: stores.approvals(),
    idempotency: stores.idempotency(),
    decisions: stores.decisions(),
    intents: stores.intents(),
    evidence: stores.evidence(),
    now: () => new Date("2026-12-20T10:00:00Z"),
  });
  return { door, port, events };
}

const row = { date: "2026-10-31", description: "OPENING BALANCE", amount: "1000.00", currency: "PKR", category: "5100" };

describe("the statement import", () => {
  it("refuses the whole file for one malformed row, and posts nothing", async () => {
    const { door, port } = setup();
    const bad = await importStatement(ownerA, { fileSha256: FILE_HASH, rows: [row, { ...row, date: "2026-02-30" }] }, door);
    expect(bad).toMatchObject({ status: "refused", row: 2 });
    expect(port.postedEntries()).toHaveLength(0);

    const extra = await importStatement(ownerA, { fileSha256: FILE_HASH, rows: [{ ...row, companyId: "company-b" }] }, door);
    expect(extra.status).toBe("refused");
    expect(port.postedEntries()).toHaveLength(0);

    const badAmount = await importStatement(ownerA, { fileSha256: FILE_HASH, rows: [{ ...row, amount: "1,000.00" }] }, door);
    expect(badAmount.status).toBe("refused");
    expect(port.postedEntries()).toHaveLength(0);
  });

  it("posts a valid export through the door with its evidence", async () => {
    const { door, port, events } = setup();
    const result = await importStatement(ownerA, { fileSha256: FILE_HASH, rows: [row, { ...row, amount: "-25.50" }] }, door);
    expect(result).toMatchObject({ status: "imported", rows: 2 });
    expect(port.postedEntries()).toHaveLength(2);
    expect(events).toContain("evidence");
  });

  it("posts once when the same export is imported twice (the file hash is the key)", async () => {
    const { door, port } = setup();
    await importStatement(ownerA, { fileSha256: FILE_HASH, rows: [row] }, door);
    await importStatement(ownerA, { fileSha256: FILE_HASH, rows: [row] }, door);
    expect(port.postedEntries()).toHaveLength(1);
  });

  it("refuses a viewer: the door checks the role in code", async () => {
    const { door, port } = setup();
    const result = await importStatement(viewerA, { fileSha256: FILE_HASH, rows: [row] }, door);
    expect(result).toMatchObject({ status: "refused" });
    expect(port.postedEntries()).toHaveLength(0);
  });
});
