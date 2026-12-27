// Step 29: the worker platform. Control plane, model router, governance and the
// public API - each rule checked in code.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { CaseFile } from "../../src/casefile/case-file.js";
import { memoryCaseFileStore } from "../../src/casefile/store.js";
import { fakeAdapter } from "../../src/dsor/adapters/fake.js";
import { Door, memoryDoorStores } from "../../src/dsor/door.js";
import { ApprovalService, memoryApprovalStore } from "../../src/worker/approvals.js";
import { memoryUsageStore, readOwnUsage } from "../../src/usage/usage.js";
import { ControlPlane, memoryControlPlaneStore } from "../../src/platform/control-plane.js";
import { ModelRouter } from "../../src/platform/model-router.js";
import { checkContract, checkWorkflowStart, planContext, routingReport } from "../../src/platform/governance.js";
import { ApiKeys, RateLimiter, deliverWebhook, handlePublicApi, memoryApiKeyStore, openApiDocument, verifyWebhook } from "../../src/api/public-api.js";
import { modelVisibleTools } from "../../src/mcp/server.js";
import { TOOLS, type ToolDeps } from "../../src/tools/registry.js";
import { z } from "zod";

const ownerA: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };
const ownerB: Caller = { userId: "owner-b", companyId: "company-b", role: "owner" };

async function setup() {
  const events: string[] = [];
  const stores = memoryDoorStores(events);
  const port = fakeAdapter({
    accounts: [],
    transactions: [
      { companyId: "company-a", id: "t-a", date: "2026-11-02", description: "A FLOUR [5100]", amountMinor: 1000n, currency: "PKR" },
      { companyId: "company-b", id: "t-b", date: "2026-11-02", description: "B SECRET [5100]", amountMinor: 9999n, currency: "PKR" },
    ],
  });
  const baseMemberships = stores.memberships([
    { userId: "owner-a", companyId: "company-a", role: "owner" },
    { userId: "owner-b", companyId: "company-b", role: "owner" },
  ]);
  const now = () => new Date("2026-12-20T10:00:00Z");
  const usage = memoryUsageStore();
  const keys = new ApiKeys({ store: memoryApiKeyStore(), now });
  // The door re-checks authority in the store: a person from memberships, a key
  // principal from the key rows (so a revoked key is refused at the very next check).
  const memberships = {
    roleOf: async (userId: string, companyId: string) => (await keys.roleOf(userId, companyId)) ?? baseMemberships.roleOf(userId, companyId),
    remove: (userId: string, companyId: string) => baseMemberships.remove(userId, companyId),
  };
  const door = new Door({
    port,
    adapterFor: () => port,
    memberships,
    rules: stores.rules({ approvalThresholdMinor: 100_000n }),
    approvals: stores.approvals(),
    idempotency: stores.idempotency(),
    decisions: stores.decisions(),
    intents: stores.intents(),
    evidence: stores.evidence(),
    now,
  });
  const tools: ToolDeps = { door, caseFile: new CaseFile(memoryCaseFileStore(), now), approvals: new ApprovalService({ secret: "s", store: memoryApprovalStore(), memberships, now }), now };
  let counter = 0;
  const plane = new ControlPlane({ store: memoryControlPlaneStore(), usage, now, newCorrelationId: () => `corr-${++counter}` });
  return { plane, keys, usage, tools, limiter: new RateLimiter(3, 60_000, now), now };
}

const categorizer = {
  id: "categorizer",
  name: "Categorizer",
  instructions: "Categorize one bank line.",
  tools: ["ask_books"],
  roleContract: { actions: ["read_books" as const], dataClasses: ["customer-financial" as const] },
  modelPolicy: { activity: "categorize", maxDataClass: "customer-financial" as const },
};

describe("the control plane", () => {
  it("gives each worker versioned definitions and a lifecycle; a suspended worker takes no assignments", async () => {
    const { plane } = await setup();
    const v1 = await plane.register(categorizer);
    const v2 = await plane.register({ ...categorizer, instructions: "Categorize one bank line, with its account." });
    expect([v1.version, v2.version]).toEqual([1, 2]);
    expect((await plane.latest("categorizer")).version).toBe(2);

    await plane.suspend("categorizer");
    await expect(plane.assign(ownerA, "categorize", ["categorizer"])).rejects.toMatchObject({ code: "no-worker" });
    await plane.resume("categorizer");
    const assignment = await plane.assign(ownerA, "categorize", ["categorizer"]);
    expect(assignment.workerVersion).toBe(2);
  });

  it("keeps assignments to their own company, with one correlation id, charged once", async () => {
    const { plane, usage } = await setup();
    await plane.register(categorizer);
    const forA = await plane.assign(ownerA, "categorize", ["categorizer"]);
    const forB = await plane.assign(ownerB, "categorize", ["categorizer"]);
    expect(forA.correlationId).not.toBe(forB.correlationId);
    expect((await plane.assignmentsOf(ownerA)).map((row) => row.companyId)).toEqual(["company-a"]);

    // One company can't charge another company's assignment.
    await expect(plane.charge(ownerB, forA, { kind: "categorize", model: "m", tokensIn: 1, tokensOut: 1, costMicroUsd: 10, reviewMinutes: 0, outcome: "pending" })).rejects.toMatchObject({ code: "not-yours" });

    await plane.charge(ownerA, forA, { kind: "categorize", model: "m", tokensIn: 1, tokensOut: 1, costMicroUsd: 10, reviewMinutes: 0, outcome: "accepted" });
    const rows = await readOwnUsage(ownerA, usage);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.workerId).toBe("categorizer");
    expect(rows[0]?.jobId).toBe(forA.correlationId);
    expect(await readOwnUsage(ownerB, usage)).toHaveLength(0);
  });
});

describe("the model router", () => {
  const models = [
    { id: "frontier", provider: "p1", model: "big", inputPricePerMTok: 3, outputPricePerMTok: 15, limits: { contextTokens: 200_000, outputTokens: 8000 }, allowedDataClasses: ["public", "customer-financial", "personal"] as const },
    { id: "cheap", provider: "p2", model: "small", inputPricePerMTok: 0.1, outputPricePerMTok: 0.2, limits: { contextTokens: 32_000, outputTokens: 4000 }, allowedDataClasses: ["public"] as const },
  ];

  it("never sends a data class to a model not allowed for it, even as a fallback", () => {
    const router = new ModelRouter(models.map((m) => ({ ...m, allowedDataClasses: [...m.allowedDataClasses] })), { categorize: ["cheap", "frontier"] });
    expect(router.route("categorize", "public").id).toBe("cheap");
    expect(router.route("categorize", "customer-financial").id).toBe("frontier");
    expect(router.fallbacks("categorize", "personal").map((m) => m.id)).toEqual(["frontier"]);
  });

  it("prices a call in micro-USD exactly", () => {
    const router = new ModelRouter(models.map((m) => ({ ...m, allowedDataClasses: [...m.allowedDataClasses] })));
    expect(router.estimateCostMicroUsd("frontier", 1000, 100)).toBe(3000 + 1500);
  });
});

describe("governance", () => {
  it("refuses a tool or action outside the worker's role contract, in code", async () => {
    const { plane } = await setup();
    const worker = await plane.register(categorizer);
    expect(checkContract(worker, { tool: "ask_books", action: "read_books" })).toEqual({ ok: true });
    expect(checkContract(worker, { tool: "approve_close", action: "approve_close" })).toMatchObject({ ok: false, code: "tool-not-in-contract" });
    expect(checkContract(worker, { tool: "ask_books", action: "approve_close" })).toMatchObject({ ok: false, code: "action-not-in-contract" });
    expect(checkWorkflowStart(worker, "start_close")).toMatchObject({ ok: false });
  });

  it("plans context within a token budget, the instructions first", () => {
    const planned = planContext({
      instructions: "Rule one: never guess. Rule two: cite the entry.",
      caseRecords: Array.from({ length: 20 }, (_, index) => `record ${index}: ${"detail ".repeat(20)}`),
      memory: Array.from({ length: 10 }, (_, index) => `memory ${index}: ${"note ".repeat(20)}`),
      budgetTokens: 100,
    });
    expect(planned.tokensUsed).toBeLessThanOrEqual(100);
    expect(planned.sections[0]?.name).toBe("instructions");
    expect(planned.dropped.caseRecords + planned.dropped.memory).toBeGreaterThan(0);
  });

  it("reports calls, cost, fallbacks and the breakdown by worker, model, activity and data class", async () => {
    const { plane, usage } = await setup();
    await plane.register(categorizer);
    const assignment = await plane.assign(ownerA, "categorize", ["categorizer"]);
    await plane.charge(ownerA, assignment, { kind: "categorize", model: "frontier", dataClass: "customer-financial", fallbackFrom: "cheap", tokensIn: 10, tokensOut: 5, costMicroUsd: 100, reviewMinutes: 1, outcome: "accepted" });
    const report = routingReport(await readOwnUsage(ownerA, usage));
    expect(report).toMatchObject({ calls: 1, costMicroUsd: 100, fallbacks: 1 });
    expect(report.byWorker.categorizer).toEqual({ calls: 1, costMicroUsd: 100 });
    expect(report.byDataClass["customer-financial"]).toEqual({ calls: 1, costMicroUsd: 100 });
  });
});

describe("the public API", () => {
  it("takes the company from the key: a key for A gets nothing from B", async () => {
    const { keys, tools, limiter } = await setup();
    const { key } = await keys.issue(ownerA, { role: "owner", scopes: ["read_books"] });
    const response = await handlePublicApi(
      { method: "POST", path: "/api/v1/tools/ask_books", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ query: { kind: "spend_by_category", period: "2026-11", category: "5100" } }) },
      { keys, limiter, tools },
    );
    expect(response.status).toBe(200);
    const text = JSON.stringify(response.body);
    expect(text).toContain("A FLOUR");
    expect(text).not.toContain("B SECRET");
  });

  it("refuses a revoked key at once, and a key without the tool's scope", async () => {
    const { keys, tools, limiter } = await setup();
    const issued = await keys.issue(ownerA, { role: "owner", scopes: ["read_books"] });
    await keys.revoke(ownerA, issued.id);
    const revoked = await handlePublicApi({ method: "POST", path: "/api/v1/tools/ask_books", headers: { authorization: `Bearer ${issued.key}` }, body: "{}" }, { keys, limiter, tools });
    expect(revoked.status).toBe(401);

    const narrow = await keys.issue(ownerA, { role: "owner", scopes: ["read_books"] });
    const outOfScope = await handlePublicApi({ method: "POST", path: "/api/v1/tools/start_close", headers: { authorization: `Bearer ${narrow.key}` }, body: JSON.stringify({ period: "2026-11" }) }, { keys, limiter, tools });
    expect(outOfScope.status).toBe(403);
    expect((outOfScope.body as { action?: string }).action).toBe("start_close");
  });

  it("rate-limits one key", async () => {
    const { keys, tools, limiter } = await setup();
    const { key } = await keys.issue(ownerA, { role: "owner", scopes: ["read_books"] });
    const call = () => handlePublicApi({ method: "POST", path: "/api/v1/tools/get_close_status", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ period: "2026-11" }) }, { keys, limiter, tools });
    expect([(await call()).status, (await call()).status, (await call()).status, (await call()).status]).toEqual([200, 200, 200, 429]);
  });

  it("never issues a key that carries approve_close (the founder's decision, 22 Dec 2026)", async () => {
    const { keys } = await setup();
    await expect(keys.issue(ownerA, { role: "reviewer", scopes: ["approve_close"] })).rejects.toMatchObject({ code: "not-allowed" });
    await expect(keys.issue(ownerA, { role: "owner", scopes: ["read_books", "approve_close"] })).rejects.toMatchObject({ code: "not-allowed" });
    // A key without it is issued normally.
    await expect(keys.issue(ownerA, { role: "reviewer", scopes: ["read_books"] })).resolves.toMatchObject({ key: expect.stringMatching(/^ld_/) });
  });

  it("describes every model-visible tool in openapi.json, generated from the tool layer", () => {
    const document = openApiDocument() as { paths: Record<string, { post: { requestBody: { content: { "application/json": { schema: unknown } } } } }> };
    for (const tool of modelVisibleTools()) {
      const path = document.paths[`/api/v1/tools/${tool.name}`];
      expect(path).toBeTruthy();
      expect(path!.post.requestBody.content["application/json"].schema).toEqual(z.toJSONSchema(tool.input));
    }
    expect(Object.keys(document.paths)).toHaveLength(modelVisibleTools().length);
    expect(TOOLS.some((tool) => tool.hiddenFromModel)).toBe(true); // hidden tools are not in the API description
  });

  it("signs a webhook and acts on a retried delivery once", async () => {
    const secret = "hook-secret";
    const acted = new Map<string, number>();
    let sends = 0;
    const result = await deliverWebhook(
      { id: "ev-1", type: "close.ready", companyId: "company-a", payload: { period: "2026-11" }, at: "2026-12-20T10:00:00Z" },
      {
        secret,
        url: "https://customer.example/hook",
        now: () => new Date("2026-12-20T10:00:00Z"),
        delivered: { has: async (id) => acted.has(id), mark: async (id) => void acted.set(id, 1) },
        sender: async (_url, body, headers) => {
          sends += 1;
          expect(verifyWebhook(secret, body, headers["x-signature"]!)).toBe(true);
          return { status: sends < 3 ? 500 : 200 };
        },
      },
    );
    expect(result).toEqual({ delivered: true, attempts: 3 });
    // A later run for the same event sends nothing.
    const again = await deliverWebhook(
      { id: "ev-1", type: "close.ready", companyId: "company-a", payload: {}, at: "2026-12-20T11:00:00Z" },
      { secret, url: "https://customer.example/hook", now: () => new Date("2026-12-20T11:00:00Z"), delivered: { has: async (id) => acted.has(id), mark: async () => {} }, sender: async () => ({ status: 200 }) },
    );
    expect(again.attempts).toBe(0);
    expect(sends).toBe(3);
  });
});
