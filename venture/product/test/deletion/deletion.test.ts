// Step 30: deletion with proof - every store emptied and verified, the lineage
// record written, append-only case files erased with an erasure record.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { CaseFile } from "../../src/casefile/case-file.js";
import { memoryCaseFileStore } from "../../src/casefile/store.js";
import { deleteCompany, eraseCompanyCaseFiles, memoryDeletionWorld, memoryLineageStore } from "../../src/deletion/deletion.js";
import { memoryConnectorStore, connectorFor } from "../../src/tenant/connectors.js";

const owner = (companyId: string): Caller => ({ userId: `owner-${companyId}`, companyId, role: "owner" });
const now = () => new Date("2026-12-20T10:00:00Z");

describe("deleting a company", () => {
  it("removes it from every store, verifies each, and writes the lineage record", async () => {
    const world = memoryDeletionWorld();
    world.seed("company-a");
    world.seed("company-b");
    const lineage = memoryLineageStore();
    const record = await deleteCompany("company-a", { targets: world.targets, lineage, requestedBy: "owner", now });

    expect(record.complete).toBe(true);
    expect(record.deleted.every((entry) => entry.remaining === 0)).toBe(true);
    expect(record.deleted.some((entry) => entry.removed > 0)).toBe(true);
    expect(lineage.rows).toHaveLength(1);
    // The other company is untouched.
    expect(await world.targets[0]!.remaining("company-b")).toBeGreaterThan(0);
  });

  it("reports what it could not delete, and marks the record incomplete", async () => {
    const world = memoryDeletionWorld();
    world.seed("company-a");
    const lineage = memoryLineageStore();
    const stubborn = [
      ...world.targets,
      { store: "Backups", deleteCompany: async () => 0, remaining: async () => 2, cantDelete: "rotated copies expire in 30 days" },
    ];
    const record = await deleteCompany("company-a", { targets: stubborn, lineage, requestedBy: "owner", now, kept: [{ store: "Backups", reason: "expire by rotation" }] });
    expect(record.complete).toBe(false);
    expect(record.deleted.find((entry) => entry.store === "Backups")).toMatchObject({ remaining: 2, note: "rotated copies expire in 30 days" });
    expect(record.kept).toEqual([{ store: "Backups", reason: "expire by rotation" }]);
  });

  it("erases case-file content without rewriting history: the record stays, an erasure record is appended", async () => {
    const caseFile = new CaseFile(memoryCaseFileStore(), now);
    const caller = owner("company-a");
    const matter = await caseFile.openMatter(caller, "2026-11");
    const secret = await caseFile.record(caller, matter.id, { kind: "claim", text: "the owner's bank account is 1234", channel: "human-confirmed", occurredAt: "2026-12-01T00:00:00Z" });
    const decision = await caseFile.record(caller, matter.id, { kind: "decision", action: "posted the close", read: [], ksorVersions: [], channel: "system", occurredAt: "2026-12-02T00:00:00Z" });

    const erased = await eraseCompanyCaseFiles("company-a", [matter.id], caseFile, caller, "customer asked to be deleted");
    expect(erased).toBeGreaterThan(0);

    const history = await caseFile.history(caller, matter.id);
    const old = history.find((row) => row.id === secret.id)!;
    expect(old.text).toBe("[erased at the company's request]");
    expect(old.id).toBe(secret.id); // the shape stays
    expect(history.find((row) => row.id === decision.id)?.text).toBe("posted the close"); // decisions stay
    expect(history.some((row) => row.text.startsWith("erasure:"))).toBe(true);
    // Idempotent: a second erase adds no second erasure for the same record.
    const before = history.length;
    await eraseCompanyCaseFiles("company-a", [matter.id], caseFile, caller, "again");
    expect((await caseFile.history(caller, matter.id)).length).toBe(before);
  });
});

describe("per-company connectors", () => {
  it("resolves only the assignment company's own credentials, never another company's", async () => {
    const store = memoryConnectorStore();
    await store.save({ companyId: "company-a", connector: "bank-feed", credentialRef: "secret:/company-a/bank", connectedAt: "2026-12-01T00:00:00Z", revokedAt: null });
    await store.save({ companyId: "company-b", connector: "bank-feed", credentialRef: "secret:/company-b/bank", connectedAt: "2026-12-01T00:00:00Z", revokedAt: null });

    const forA = await connectorFor(owner("company-a"), "bank-feed", store, "company-a");
    expect(forA.credentialRef).toBe("secret:/company-a/bank");
    // An assignment of company A can never present company B.
    await expect(connectorFor(owner("company-b"), "bank-feed", store, "company-a")).rejects.toMatchObject({ code: "not-yours" });

    await store.revoke("company-a", "bank-feed", "2026-12-02T00:00:00Z");
    await expect(connectorFor(owner("company-a"), "bank-feed", store, "company-a")).rejects.toMatchObject({ code: "not-connected" });
  });
});
