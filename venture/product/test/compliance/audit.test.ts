// Step 33: the audit log's own tests - append-only, tenant-walled, owner-readable,
// and pointing at the DSoR door's records instead of copying them.
// No model, no network, made-up people.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { Refused } from "../../src/core/errors.js";
import { memoryMemberships } from "../../src/tenant/memberships.js";
import {
  approvalAuditInput,
  memoryAuditStore,
  neonAuditStore,
  readAuditLog,
  recordAuditEvent,
  recordServiceAuditEvent,
  type ComplianceSqlClient,
} from "../../src/compliance/index.js";
import { auditInputSchema } from "../../src/compliance/index.js";

const ownerA: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };
const viewerA: Caller = { userId: "viewer-a", companyId: "company-a", role: "viewer" };
const ownerB: Caller = { userId: "owner-b", companyId: "company-b", role: "owner" };
const now = () => new Date("2026-12-21T10:00:00Z");

const memberships = memoryMemberships([
  { userId: "owner-a", companyId: "company-a", role: "owner" },
  { userId: "viewer-a", companyId: "company-a", role: "viewer" },
  { userId: "owner-b", companyId: "company-b", role: "owner" },
]);

describe("append-only", () => {
  it("the store has append and a company read, and no update or delete path", () => {
    const store = memoryAuditStore();
    expect(Object.keys(store).sort()).toEqual(["append", "forCompany"]);
    expect("update" in store).toBe(false);
    expect("delete" in store).toBe(false);
  });

  it("editing what you read never edits the log", async () => {
    const store = memoryAuditStore();
    await recordAuditEvent(ownerA, { action: "sign_in", summary: "Signed in." }, store, now);
    const first = await store.forCompany("company-a", "owner-a");
    first[0]!.summary = "changed by the reader";
    first.pop();
    const again = await store.forCompany("company-a", "owner-a");
    expect(again).toHaveLength(1);
    expect(again[0]!.summary).toBe("Signed in.");
  });

  it("the input refuses a company id, an actor or a time of the writer's choosing", () => {
    for (const field of [{ companyId: "company-b" }, { actor: "owner-b" }, { at: "2020-01-01T00:00:00Z" }]) {
      expect(() => auditInputSchema.parse({ action: "export", summary: "Exported the books.", ...field })).toThrow();
    }
  });
});

describe("the tenant wall", () => {
  it("a company reads only its own audit rows", async () => {
    const store = memoryAuditStore();
    await recordAuditEvent(ownerA, { action: "sign_in", summary: "A signed in." }, store, now);
    await recordAuditEvent(ownerB, { action: "sign_in", summary: "B signed in." }, store, now);
    const rowsA = await store.forCompany("company-a", "owner-a");
    expect(rowsA).toHaveLength(1);
    expect(rowsA[0]!.companyId).toBe("company-a");
    expect(rowsA[0]!.summary).toBe("A signed in.");
  });

  it("a caller from another company never reaches these rows, even with the id", async () => {
    const store = memoryAuditStore();
    await recordAuditEvent(ownerA, { action: "sign_in", summary: "A signed in." }, store, now);
    const outside: Caller = { userId: "owner-b", companyId: "company-a", role: "owner" }; // claims A, is not a member
    await expect(readAuditLog(outside, { memberships, store })).rejects.toBeInstanceOf(Refused);
    const rowsB = await readAuditLog(ownerB, { memberships, store });
    expect(rowsB).toEqual([]);
  });
});

describe("who may read", () => {
  it("the owner reads the log", async () => {
    const store = memoryAuditStore();
    await recordAuditEvent(ownerA, { action: "role_change", targetType: "membership", targetId: "member-1", summary: "Changed a role from viewer to reviewer." }, store, now);
    const rows = await readAuditLog(ownerA, { memberships, store });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.action).toBe("role_change");
  });

  it("a viewer and a reviewer are refused", async () => {
    const store = memoryAuditStore();
    const reviewerA: Caller = { userId: "reviewer-a", companyId: "company-a", role: "reviewer" };
    const withReviewer = memoryMemberships([
      { userId: "owner-a", companyId: "company-a", role: "owner" },
      { userId: "viewer-a", companyId: "company-a", role: "viewer" },
      { userId: "reviewer-a", companyId: "company-a", role: "reviewer" },
    ]);
    for (const caller of [viewerA, reviewerA]) {
      const refused = await readAuditLog(caller, { memberships: withReviewer, store }).catch((error: unknown) => error);
      expect(refused).toBeInstanceOf(Refused);
      if (refused instanceof Refused) expect(refused.code).toBe("forbidden");
    }
  });

  it("the role is re-checked in the store, not taken from the caller's word", async () => {
    // A removed owner still carries role "owner" on an old caller; the store says viewer now.
    const demoted = memoryMemberships([{ userId: "owner-a", companyId: "company-a", role: "viewer" }]);
    await expect(readAuditLog(ownerA, { memberships: demoted, store: memoryAuditStore() })).rejects.toBeInstanceOf(Refused);
  });
});

describe("beside the door's records, not a second copy", () => {
  it("an approval entry points at the door's intent and evidence", async () => {
    const store = memoryAuditStore();
    const input = approvalAuditInput({ intentId: "intent-1", evidenceId: "evidence-1" });
    await recordAuditEvent(ownerA, input, store, now);
    const [row] = await store.forCompany("company-a", "owner-a");
    expect(row!.action).toBe("approval");
    expect(row!.targetId).toBe("intent-1");
    expect(row!.doorEvidenceId).toBe("evidence-1");
  });

  it("an approval entry cannot carry the door's own result fields", () => {
    expect(() => auditInputSchema.parse({ ...approvalAuditInput({ intentId: "i", evidenceId: "e" }), result: { posted: true } })).toThrow();
  });
});

describe("service actions", () => {
  it("a scheduled job's entry names the service as the actor", async () => {
    const store = memoryAuditStore();
    await recordServiceAuditEvent("company-a", "retention", { action: "deletion", summary: "Retention deleted 2 usage rows." }, store, now);
    const [row] = await store.forCompany("company-a", "owner-a");
    expect(row!.actor).toBe("service:retention");
    expect(row!.action).toBe("deletion");
  });
});

describe("the Neon adapter", () => {
  it("sets the reader's user id on the transaction before the owner-only read", async () => {
    const calls: Array<{ companyId: string; text: string; params?: unknown[] }> = [];
    const sql: ComplianceSqlClient = {
      async transaction(companyId, fn) {
        return fn({
          async query(text, params) {
            calls.push({ companyId, text, params });
            if (text.startsWith("select id, company_id")) {
              return {
                rows: [
                  { id: "audit-1", company_id: "company-a", actor: "owner-a", action: "export", target_type: null, target_id: null, summary: "Exported.", door_evidence_id: null, at: "2026-12-21T10:00:00Z" },
                ],
              };
            }
            return { rows: [] };
          },
        });
      },
    };
    const rows = await neonAuditStore(sql).forCompany("company-a", "owner-a");
    expect(calls[0]!.text).toContain("set_config('app.user_id'");
    expect(calls[0]!.params).toEqual(["owner-a"]);
    expect(calls[0]!.companyId).toBe("company-a");
    expect(rows).toEqual([
      { id: "audit-1", companyId: "company-a", actor: "owner-a", action: "export", summary: "Exported.", at: "2026-12-21T10:00:00.000Z" },
    ]);
  });
});
