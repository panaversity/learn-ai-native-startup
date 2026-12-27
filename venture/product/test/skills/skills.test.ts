// Step 39: one company's skills never reach another, drafts are never served,
// the cache is private, approvals are recorded, and the owner decides who connects.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { buildCompanySkill } from "../../src/skills/company-skill.js";
import { SkillsService } from "../../src/skills/service.js";
import { memorySkillStore } from "../../src/skills/store.js";
import type { SkillVersion } from "../../src/skills/types.js";

const A = "company-a";
const B = "company-b";
const ownerA: Caller = { userId: "owner-a", companyId: A, role: "owner" };
const ownerB: Caller = { userId: "owner-b", companyId: B, role: "owner" };
const viewerA: Caller = { userId: "viewer-a", companyId: A, role: "viewer" };
const reviewerA: Caller = { userId: "reviewer-a", companyId: A, role: "reviewer" };

const now = () => new Date("2026-12-21T00:00:00Z");

function skill(overrides: Partial<SkillVersion> = {}): SkillVersion {
  return {
    skillId: "month-close",
    version: 1,
    name: "Prepare a month for close",
    description: "Use when preparing a month for close.",
    body: "# Close\n\n1. Reconcile every bank line.",
    status: "approved",
    createdAt: "2026-12-20T00:00:00Z",
    ...overrides,
  };
}

async function setup() {
  const store = memorySkillStore();
  const audited: string[] = [];
  const service = new SkillsService({ store, now, audit: async (entry) => void audited.push(`${entry.action} ${entry.what}`) });
  return { store, service, audited };
}

describe("skills over MCP", () => {
  it("lists shared skills to every company and a company skill only to its own company", async () => {
    const { store, service } = await setup();
    await store.saveShared(skill({ skillId: "ledger-method", name: "How Ledger Desk works" }));
    await store.saveCompany(A, skill({ skillId: "shop-a-rules" }));

    const forA = await service.list(ownerA);
    const forB = await service.list(ownerB);
    expect(forA.skills.map((row) => row.skillId).sort()).toEqual(["ledger-method", "shop-a-rules"]);
    expect(forB.skills.map((row) => row.skillId)).toEqual(["ledger-method"]);
    expect(forA.cache).toBe("private");
  });

  it("never serves a draft, and serves the approved version only", async () => {
    const { store, service } = await setup();
    await store.saveCompany(A, skill({ skillId: "draft-only", status: "draft" }));
    expect((await service.list(ownerA)).skills).toEqual([]);
    await expect(service.get(ownerA, "draft-only", "company")).rejects.toMatchObject({ code: "not-found" });

    await store.saveCompany(A, skill({ skillId: "approved-one", version: 2, status: "approved" }));
    const got = await service.get(ownerA, "approved-one", "company");
    expect(got.skill.version).toBe(2);
  });

  it("keeps the cache private: B never gets A's cached answer", async () => {
    const { store, service } = await setup();
    await store.saveCompany(A, skill({ skillId: "cached", body: "A's secret method" }));
    await expect(service.get(ownerB, "cached", "company")).rejects.toMatchObject({ code: "not-found" });
    // A's entry is still A's.
    expect((await service.get(ownerA, "cached", "company")).skill.body).toContain("A's secret");
  });

  it("serves a newly approved version after approval: the cache is cleared", async () => {
    const { store, service, audited } = await setup();
    await store.saveCompany(A, skill({ skillId: "growing", version: 1, body: "v1" }));
    expect((await service.get(ownerA, "growing", "company")).skill.body).toBe("v1");
    await store.saveCompany(A, skill({ skillId: "growing", version: 2, status: "draft", body: "v2" }));
    await service.approveCompanySkill(ownerA, "growing", 2);
    expect((await service.get(ownerA, "growing", "company")).skill.body).toBe("v2");
    expect(audited).toEqual(["skill.approved growing@2"]);
  });

  it("only the owner approves, and only their own company's draft", async () => {
    const { store, service } = await setup();
    await store.saveCompany(A, skill({ skillId: "mine", status: "draft" }));
    await expect(service.approveCompanySkill(viewerA, "mine", 1)).rejects.toMatchObject({ code: "not-allowed" });
    await expect(service.approveCompanySkill(ownerB, "mine", 1)).rejects.toMatchObject({ code: "not-found" });
    await expect(service.approveCompanySkill(ownerA, "mine", 1)).resolves.toEqual({ approved: true });
  });

  it("the owner decides who may connect; the default is owner only", async () => {
    const { service } = await setup();
    expect(await service.canConnect(ownerA)).toBe(true);
    expect(await service.canConnect(viewerA)).toBe(false);
    await expect(service.setConnectionPolicy(viewerA, { allowedRoles: ["owner", "viewer"], allowedUserIds: [] })).rejects.toMatchObject({ code: "not-allowed" });
    await service.setConnectionPolicy(ownerA, { allowedRoles: ["owner", "reviewer"], allowedUserIds: [] });
    expect(await service.canConnect(reviewerA)).toBe(true);
    expect(await service.canConnect(viewerA)).toBe(false);
    // A named person is allowed whatever their role.
    await service.setConnectionPolicy(ownerA, { allowedRoles: ["owner"], allowedUserIds: [viewerA.userId] });
    expect(await service.canConnect(viewerA)).toBe(true);
  });

  it("builds a company skill from its settings as a draft", () => {
    const built = buildCompanySkill({
      companyName: "Ayesha Fabrics",
      chartOfAccounts: [{ code: "5100", name: "Cost of goods" }],
      approvalLimitMinor: 100_000n,
      currency: "PKR",
      ownerRules: ["fuel is always the van, never personal"],
      now: new Date("2026-12-21T00:00:00Z"),
    });
    expect(built.status).toBe("draft");
    expect(built.body).toContain("| 5100 | Cost of goods |");
    expect(built.body).toContain("PKR 1000.00");
    expect(built.body).toContain("fuel is always the van");
  });
});
