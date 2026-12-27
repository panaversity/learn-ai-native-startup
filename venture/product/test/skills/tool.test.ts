// Step 39: the two skill tools are in the one registry, checked like every tool.
import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { SkillsService } from "../../src/skills/service.js";
import { memorySkillStore } from "../../src/skills/store.js";
import { callTool, type ToolDeps } from "../../src/tools/registry.js";

const viewerA: Caller = { userId: "viewer-a", companyId: "company-a", role: "viewer" };
const ownerB: Caller = { userId: "owner-b", companyId: "company-b", role: "owner" };

async function deps() {
  const store = memorySkillStore();
  await store.saveShared({ skillId: "ledger-method", version: 1, name: "Method", description: "Use for a close.", body: "1. Reconcile.", status: "approved", createdAt: "2026-12-20T00:00:00Z" });
  await store.saveCompany("company-a", { skillId: "shop-a", version: 1, name: "A rules", description: "Use for A.", body: "A's method", status: "approved", createdAt: "2026-12-20T00:00:00Z" });
  const skills = new SkillsService({ store, now: () => new Date("2026-12-21T00:00:00Z") });
  return { skills } as unknown as ToolDeps;
}

describe("the skill tools", () => {
  it("lists approved skills for a viewer", async () => {
    const result = await callTool("list_skills", viewerA, {}, await deps());
    expect(result.ok).toBe(true);
    if (result.ok) {
      const data = result.data as { skills: Array<{ skillId: string }>; cache: string };
      expect(data.skills.map((row) => row.skillId).sort()).toEqual(["ledger-method", "shop-a"]);
      expect(data.cache).toBe("private");
    }
  });

  it("never serves another company's skill", async () => {
    const result = await callTool("get_skill", ownerB, { skillId: "shop-a", scope: "company" }, await deps());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("not-found");
  });

  it("accepts no company or user id in its input", async () => {
    const result = await callTool("list_skills", viewerA, { companyId: "company-b" }, await deps());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("invalid-input");
  });
});
