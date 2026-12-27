import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { COMPANY_TABLES, neonCompanyTargets } from "../src/deletion/neon-targets.js";
import { memoryDeletionWorld } from "../src/deletion/deletion.js";

function readMigrations(): string {
  const dir = path.resolve("migrations");
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => fs.readFileSync(path.join(dir, f), "utf8"))
    .join("\n");
}

describe("R9 deletion inventory coverage", () => {
  it("classifies every known company-keyed table from migrations", () => {
    const sql = readMigrations();
    // Tables that are clearly company-keyed in migrations and must be classified.
    const required = [
      "memberships",
      "app_rows",
      "case_matters",
      "case_records",
      "approvals",
      "usage",
      "door_decisions",
      "door_intents",
      "door_evidence",
      "door_idempotency",
      "door_approvals",
      "accounts",
      "transactions",
      "entries",
      "documents",
      "periods",
      "privacy_placeholders",
      "search_documents",
      "passages",
      "knowledge_passages",
      "audit_log",
      "retention_policies",
      "shared_skills",
      "company_skills",
      "skill_connection_policies",
      "sso_providers",
      "sso_provider_domains",
      "feedback_items",
      "experience",
      "memory",
      "memory_candidates",
    ];
    const names = new Set(COMPANY_TABLES.map((t) => t.table));
    for (const table of required) {
      expect(names.has(table), `missing classification for ${table}`).toBe(true);
      expect(sql).toContain(table); // sanity: table exists in migrations
    }
  });

  it("builds delete targets only for delete-classified tables", () => {
    const fakeSql = {
      transaction: async (_companyId: string, fn: any) => fn({ query: async () => ({ rows: [] }) }),
    };
    const targets = neonCompanyTargets(fakeSql as any);
    const deleteTables = COMPANY_TABLES.filter((t) => t.action === "delete").map((t) => "Neon: " + t.table);
    expect(targets.map((t) => t.store).sort()).toEqual(deleteTables.sort());
  });

  it("memory deletion world covers non-Neon stores (seeded proof shape)", async () => {
    const world = memoryDeletionWorld();
    world.seed("company-a");
    world.seed("company-b");
    for (const target of world.targets) {
      const removed = await target.deleteCompany("company-a");
      expect(removed).toBeGreaterThanOrEqual(1);
      expect(await target.remaining("company-a")).toBe(0);
      expect(await target.remaining("company-b")).toBeGreaterThan(0);
    }
  });
});
