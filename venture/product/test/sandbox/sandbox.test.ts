import { describe, expect, it } from "vitest";
import { Refused } from "../../src/core/errors.js";
import { SANDBOX_COMPANY_ID, assertSandboxCompany, sandboxWorld } from "../../src/sandbox/index.js";
import { memorySandboxStore, resetSandbox } from "../../src/sandbox/reset.js";

const CUSTOMER = "company-real";

function storeWithCustomer() {
  return memorySandboxStore({
    [CUSTOMER]: { entries: [{ id: "real-e01" }, { id: "real-e02" }], questions: [{ id: "real-q01" }] },
  });
}

describe("the sandbox tenant", () => {
  it("resets to the made-up world", async () => {
    const { store } = storeWithCustomer();
    const result = await resetSandbox(store, new Date("2026-12-22T00:00:00Z"));
    expect(result).toMatchObject({ companyId: SANDBOX_COMPANY_ID, entries: 10, questions: 3, resetAt: "2026-12-22T00:00:00.000Z" });
  });

  it("is idempotent: a second reset gives the same rows, not twice as many", async () => {
    const { store } = storeWithCustomer();
    await resetSandbox(store);
    const second = await resetSandbox(store);
    expect(second).toMatchObject({ entries: 10, questions: 3 });
  });

  it("never touches a customer's rows", async () => {
    const { store, rows } = storeWithCustomer();
    await resetSandbox(store);
    expect(rows.get(CUSTOMER)).toEqual({ entries: [{ id: "real-e01" }, { id: "real-e02" }], questions: [{ id: "real-q01" }] });
  });

  it("refuses any company that is not the sandbox's own, even one with the sandbox prefix", () => {
    expect(() => assertSandboxCompany("sandbox-other")).toThrow(Refused);
    expect(() => assertSandboxCompany(CUSTOMER)).toThrow(Refused);
    expect(() => assertSandboxCompany(SANDBOX_COMPANY_ID)).not.toThrow();
  });

  it("holds only made-up rows: sandbox ids, exact money, and no person's details", () => {
    const world = sandboxWorld();
    const personShapes = /@|\b\d{10,}\b|\+92/i;
    for (const entry of world.entries) {
      expect(entry.id.startsWith("sbx-")).toBe(true);
      expect(entry.amount).toMatch(/^\d+\.\d{2}$/);
      expect(personShapes.test(`${entry.description} ${entry.account}`)).toBe(false);
    }
    for (const question of world.questions) {
      expect(question.id.startsWith("sbx-")).toBe(true);
      expect(personShapes.test(question.question + question.suggestion)).toBe(false);
    }
  });

  it("hands out a copy: changing a world never changes the next one", () => {
    const first = sandboxWorld();
    (first.entries[0] as { description: string }).description = "changed";
    expect(sandboxWorld().entries[0]!.description).not.toBe("changed");
  });
});
