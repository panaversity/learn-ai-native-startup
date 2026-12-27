import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const sqlWithComments = readFileSync(fileURLToPath(new URL("../migrations/0001_notes.sql", import.meta.url)), "utf8");
// Check statements, not comments: a comment may legitimately mention BYPASSRLS.
const sql = sqlWithComments.replace(/--[^\n]*/g, "");

/**
 * Guards, not proof: they check the migration keeps the parts the tenant wall
 * depends on. The wall itself is proven in rls.integration.test.ts.
 */
describe("migration 0001_notes.sql", () => {
  it("enables AND forces row-level security, so the owner is filtered too", () => {
    expect(sql).toMatch(/alter\s+table\s+notes\s+enable\s+row\s+level\s+security/i);
    expect(sql).toMatch(/alter\s+table\s+notes\s+force\s+row\s+level\s+security/i);
  });

  it("has one policy that checks both what may be read and what may be written", () => {
    expect(sql).toMatch(/using\s*\(\s*company_id\s*=\s*current_setting\('app\.company_id',\s*true\)\s*\)/i);
    expect(sql).toMatch(/with\s+check\s*\(\s*company_id\s*=\s*current_setting\('app\.company_id',\s*true\)\s*\)/i);
  });

  it("reads the setting in its safe form, which returns null instead of erroring", () => {
    expect(sql).toMatch(/current_setting\('app\.company_id',\s*true\)/i);
  });

  it("gives the worker role no BYPASSRLS", () => {
    expect(sql).toMatch(/create role[^;]*nobypassrls/i);
    // The only mention of BYPASSRLS is inside NOBYPASSRLS.
    expect(sql).not.toMatch(/(?<!no)bypassrls/i);
  });
});
