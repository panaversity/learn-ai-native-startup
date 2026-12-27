import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Caller } from "../src/core/context.js";
import { fakeAdapter } from "../src/dsor/adapters/fake.js";
import { Door, memoryDoorStores } from "../src/dsor/door.js";
import { RULES_BY_ACTION, admittedRules, KSOR_BUILD, renderAdmittedRules, ruleVersionsForAction } from "../src/worker/ksor.js";

const owner: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };

function setup(ksor?: { versionsFor(action: string): string[] }) {
  const events: string[] = [];
  const stores = memoryDoorStores(events);
  const decisions = stores.decisions();
  const port = fakeAdapter({ accounts: [], transactions: [] });
  const memberships = stores.memberships([{ userId: "owner-a", companyId: "company-a", role: "owner" }]);
  const door = new Door({
    port,
    adapterFor: () => port,
    memberships,
    rules: stores.rules({ approvalThresholdMinor: 100_000n }),
    approvals: stores.approvals(),
    idempotency: stores.idempotency(),
    decisions,
    intents: stores.intents(),
    evidence: stores.evidence(),
    ksor,
    now: () => new Date("2026-12-20T10:00:00Z"),
  });
  return { door, decisions, port };
}

describe("the admitted KSoR rules", () => {
  it("loads only stable, approved rule documents, each with a real content version", () => {
    const rules = admittedRules();
    expect(rules.length).toBe(20);
    expect(new Set(rules.map((rule) => rule.id)).size).toBe(rules.length);
    for (const rule of rules) {
      expect(rule.version).toMatch(/^[a-f0-9]{64}$/);
      expect(rule.title).toMatch(/^Rule \d+:/);
      expect(rule.text.length).toBeGreaterThan(20);
    }
    expect(KSOR_BUILD.buildId).toMatch(/^sha256:/);
  });

  it("records the version of the actual rule file, so a recorded version is not invented", () => {
    for (const rule of admittedRules()) {
      const source = readFileSync(join(process.cwd(), "..", "ksor", "knowledge", "rules", `${rule.id}.md`));
      expect(createHash("sha256").update(source).digest("hex")).toBe(rule.version);
    }
  });

  it("maps each action only to admitted documents", () => {
    const ids = new Set(admittedRules().map((rule) => rule.id));
    for (const mapped of Object.values(RULES_BY_ACTION)) {
      for (const id of mapped) expect(ids.has(id)).toBe(true);
    }
    expect(ruleVersionsForAction("no-such-action")).toEqual([]);
  });

  it("renders every admitted rule with its document and version into the prompt section", () => {
    const text = renderAdmittedRules();
    for (const rule of admittedRules()) expect(text).toContain(`${rule.id}@${rule.version}`);
  });

  it("records the mapped versions in the door's decision", async () => {
    const { door, decisions } = setup({ versionsFor: ruleVersionsForAction });
    await door.execute(owner, { kind: "post_entries", entries: [{ date: "2026-12-20", description: "X", amountMinor: 100n, currency: "PKR", category: "x" }] }, "k1");
    const expected = RULES_BY_ACTION.post_entries.map((id) => {
      const rule = admittedRules().find((candidate) => candidate.id === id)!;
      return `${rule.id}@${rule.version}`;
    });
    expect(decisions.rows[0].ksorVersions).toEqual(expected);
  });

  it("records the approve_close rules on an approval command", async () => {
    const { door, decisions } = setup({ versionsFor: ruleVersionsForAction });
    await door.execute(owner, { kind: "approve", intentId: "expense-x" }, "approve:expense-x");
    expect(decisions.rows.map((row) => row.ksorVersions)).toEqual([ruleVersionsForAction("approve_close")]);
  });

  it("records no version when the door has no KSoR source (nothing is claimed)", async () => {
    const { door, decisions } = setup();
    await door.execute(owner, { kind: "post_entries", entries: [{ date: "2026-12-20", description: "X", amountMinor: 100n, currency: "PKR", category: "x" }] }, "k1");
    expect(decisions.rows[0].ksorVersions).toEqual([]);
  });
});
