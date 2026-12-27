// Steps 32/33/39: the shared tenant-services wiring the Worker shell uses.
// A fake SQL client stands in for Neon, so the test proves the wiring without a key.
import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { memoryAuditStore } from "../../src/compliance/audit.js";
import { testEmbedder } from "../../src/search/embedder.js";
import { SearchService } from "../../src/search/service.js";
import { skillsAuditHook, tenantServices } from "../../src/tools/tenant-services.js";

const ownerA: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<{ rows: Row[] }>;

function fakeSql(options: { shared: Row[]; own: Row[] }) {
  const insertedAudit: Row[] = [];
  const own = options.own.map((row) => ({ ...row }));
  const sql = {
    async transaction<T>(_companyId: string, fn: (tx: { query: Query }) => Promise<T>): Promise<T> {
      return fn({
        async query(text, params) {
          if (text.startsWith("select") && text.includes("from shared_skills")) return { rows: options.shared };
          if (text.startsWith("select") && text.includes("from company_skills")) return { rows: own };
          if (text.startsWith("update company_skills set status = 'approved'")) {
            const row = own.find((candidate) => candidate.skill_id === params?.[2] && candidate.version === params?.[3]);
            if (row) Object.assign(row, { status: "approved", approved_by: params?.[0], approved_at: params?.[1] });
            return { rows: [] };
          }
          if (text.startsWith("insert into audit_log")) {
            insertedAudit.push({
              id: params?.[0],
              company_id: params?.[1],
              actor: params?.[2],
              action: params?.[3],
              target_type: params?.[4],
              summary: params?.[6],
              at: params?.[8],
            });
            return { rows: [] };
          }
          throw new Error(`Unexpected SQL in the fake: ${text}`);
        },
      });
    },
    async query() {
      throw new Error("Unexpected plain query in the fake.");
    },
  };
  return { sql, insertedAudit };
}

function skillRow(columns: { skillId: string; status: string; company?: string }): Row {
  return {
    ...(columns.company ? { company_id: columns.company } : {}),
    skill_id: columns.skillId,
    version: 1,
    name: "Method",
    description: "Use for a close.",
    body: "1. Reconcile.",
    status: columns.status,
    approved_by: columns.status === "approved" ? "expert-1" : null,
    approved_at: columns.status === "approved" ? "2026-12-20T00:00:00.000Z" : null,
    created_at: "2026-12-20T00:00:00.000Z",
    source_ksor_document: null,
    source_ksor_version: null,
  };
}

describe("tenantServices wiring", () => {
  it("builds SkillsService from the Neon store: approved skills listed, audit appended on approval", async () => {
    const { sql, insertedAudit } = fakeSql({
      shared: [skillRow({ skillId: "ledger-method", status: "approved" })],
      own: [skillRow({ skillId: "own-skill", status: "draft", company: "company-a" })],
    });
    const services = tenantServices({ sql, now: () => new Date("2026-12-22T10:00:00Z"), newId: () => "audit-1" });

    // A draft is never listed; the approved shared skill is.
    const listed = await services.skills.list(ownerA);
    expect(listed.skills.map((row) => row.skillId)).toEqual(["ledger-method"]);
    expect(listed.cache).toBe("private");

    // Approving the company's draft skill writes one admin_action audit row.
    await services.skills.approveCompanySkill(ownerA, "own-skill", 1);
    expect(insertedAudit).toEqual([
      {
        id: "audit-1",
        company_id: "company-a",
        actor: "owner-a",
        action: "admin_action",
        target_type: "skill.approved",
        summary: "Approved skill own-skill@1",
        at: "2026-12-22T10:00:00.000Z",
      },
    ]);

    const after = await services.skills.list(ownerA);
    expect(after.skills.map((row) => row.skillId)).toEqual(["ledger-method", "own-skill"]);
  });

  it("leaves search off when no threshold is configured (no guessed default)", () => {
    const { sql } = fakeSql({ shared: [], own: [] });
    const services = tenantServices({ sql, now: () => new Date("2026-12-22T10:00:00Z"), embedder: testEmbedder() });
    expect(services.search).toBeUndefined();
  });

  it("builds SearchService when a valid threshold and an embedder are supplied", () => {
    const { sql } = fakeSql({ shared: [], own: [] });
    const services = tenantServices({ sql, now: () => new Date("2026-12-22T10:00:00Z"), embedder: testEmbedder(), searchThreshold: 0.5 });
    expect(services.search).toBeInstanceOf(SearchService);
  });

  it("refuses an invalid threshold or a threshold without an embedder instead of silently changing behaviour", () => {
    const { sql } = fakeSql({ shared: [], own: [] });
    const now = () => new Date("2026-12-22T10:00:00Z");
    expect(() => tenantServices({ sql, now, embedder: testEmbedder(), searchThreshold: 0 })).toThrow(/between 0 and 1|above 0/);
    expect(() => tenantServices({ sql, now, embedder: testEmbedder(), searchThreshold: Number.NaN })).toThrow();
    expect(() => tenantServices({ sql, now, searchThreshold: 0.5 })).toThrow(/no embedder|embedder/);
  });

  it("maps the skills audit hook to the compliance action and refuses nothing", async () => {
    const store = memoryAuditStore();
    const hook = skillsAuditHook(store, () => "audit-2");
    await hook({ action: "skill.connection-changed", companyId: "company-a", userId: "owner-a", what: "owner,reviewer ", at: "2026-12-22T10:00:00.000Z" });
    const rows = await store.forCompany("company-a", "owner-a");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: "audit-2",
      companyId: "company-a",
      actor: "owner-a",
      action: "admin_action",
      targetType: "skill.connection-changed",
      summary: "Changed who may connect: owner,reviewer ",
    });
  });
});
