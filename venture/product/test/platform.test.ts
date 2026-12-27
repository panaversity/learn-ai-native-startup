import { describe, expect, it } from "vitest";
import { ControlPlane, memoryControlPlaneStore } from "../src/platform/control-plane.js";
import { checkContract } from "../src/platform/governance.js";
import { ModelRouter } from "../src/platform/model-router.js";
import { ApiKeys, handlePublicApi, memoryApiKeyStore, RateLimiter, deliverWebhook, signWebhook, verifyWebhook } from "../src/api/public-api.js";
import { memoryUsageStore } from "../src/usage/usage.js";
import type { Caller } from "../src/core/context.js";

const ownerA: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };
const ownerB: Caller = { userId: "owner-b", companyId: "company-b", role: "owner" };

function sampleWorker(id: string, activity: string) {
  return {
    id,
    name: `${id} name`,
    instructions: `You are ${id}.`,
    tools: ["ask_books"],
    roleContract: { actions: ["read_books" as const], dataClasses: ["customer-financial" as const] },
    modelPolicy: { activity, maxDataClass: "customer-financial" as const },
  };
}

describe("step 29 platform (failing-first spec)", () => {
  it("a suspended worker takes no assignments", async () => {
    const control = new ControlPlane({
      store: memoryControlPlaneStore(),
      usage: memoryUsageStore(),
      now: () => new Date("2026-12-26T00:00:00Z"),
      newCorrelationId: () => "corr-1",
    });
    await control.register(sampleWorker("categorizer", "categorize"));
    await control.suspend("categorizer");

    await expect(control.assign(ownerA, "categorize", ["categorizer"])).rejects.toMatchObject({
      code: "no-worker",
    });
  });

  it("an assignment for company A never runs on a worker instance or memory of company B", async () => {
    const usage = memoryUsageStore();
    const control = new ControlPlane({
      store: memoryControlPlaneStore(),
      usage,
      now: () => new Date("2026-12-26T00:00:00Z"),
      newCorrelationId: () => "corr-company-a",
    });
    await control.register(sampleWorker("categorizer", "categorize"));

    const assignmentA = await control.assign(ownerA, "categorize", ["categorizer"]);

    // Company B cannot see company A's assignment.
    await expect(control.assignmentsOf(ownerB)).resolves.toEqual([]);
    await expect(control.assignmentsOf(ownerA)).resolves.toMatchObject([
      { companyId: "company-a", workerId: "categorizer", correlationId: "corr-company-a" },
    ]);

    // Company B cannot charge usage against company A's assignment.
    await expect(
      control.charge(ownerB, assignmentA, {
        kind: "categorize",
        model: "cheap-model",
        tokensIn: 10,
        tokensOut: 5,
        costMicroUsd: 1,
        reviewMinutes: 0,
        outcome: "pending",
      }),
    ).rejects.toMatchObject({ code: "not-yours" });

    // The recorded usage (when charged by A) belongs only to company A.
    await control.charge(ownerA, assignmentA, {
      kind: "categorize",
      model: "cheap-model",
      tokensIn: 10,
      tokensOut: 5,
      costMicroUsd: 1,
      reviewMinutes: 0,
      outcome: "pending",
    });
    await expect(usage.forCompany("company-b")).resolves.toEqual([]);
    await expect(usage.forCompany("company-a")).resolves.toMatchObject([
      { companyId: "company-a", workerId: "categorizer", activity: "categorize", jobId: "corr-company-a" },
    ]);
  });

  it("a request carrying customer-financial data never goes to a model not allowed for it, even on fallback", () => {
    const router = new ModelRouter(
      [
        {
          id: "cheap-public",
          provider: "test",
          model: "cheap",
          inputPricePerMTok: 0.1,
          outputPricePerMTok: 0.1,
          limits: { contextTokens: 1000, outputTokens: 1000 },
          allowedDataClasses: ["public"],
        },
        {
          id: "safe-financial",
          provider: "test",
          model: "safe",
          inputPricePerMTok: 1,
          outputPricePerMTok: 1,
          limits: { contextTokens: 1000, outputTokens: 1000 },
          allowedDataClasses: ["public", "customer-financial"],
        },
      ],
      {
        categorize: ["cheap-public", "safe-financial"], // preferred model is not allowed for customer-financial
      },
    );

    const chosen = router.route("categorize", "customer-financial");
    expect(chosen.id).toBe("safe-financial");

    const fallbacks = router.fallbacks("categorize", "customer-financial");
    expect(fallbacks.map((m) => m.id)).toEqual(["safe-financial"]);
    expect(fallbacks.some((m) => m.id === "cheap-public")).toBe(false);
  });

  it("a worker calling a tool outside its role contract is refused in code", () => {
    const worker = {
      id: "reviewer-worker",
      name: "Reviewer worker",
      version: 1,
      instructions: "Review only.",
      tools: ["get_close_status", "review_open_questions"],
      roleContract: { actions: ["read_books" as const], dataClasses: ["customer-financial" as const] },
      modelPolicy: { activity: "review", maxDataClass: "customer-financial" as const },
    };

    // Tool not in contract.
    expect(checkContract(worker, { tool: "record_expense", action: "record_expense" })).toMatchObject({
      ok: false,
      code: "tool-not-in-contract",
    });

    // Tool exists but action not in contract.
    expect(checkContract(worker, { tool: "get_close_status", action: "start_close" as any })).toMatchObject({
      ok: false,
      code: "action-not-in-contract",
    });
  });

  it("every assignment has one correlation ID and charges its usage to one worker and one company", async () => {
    const usage = memoryUsageStore();
    const control = new ControlPlane({
      store: memoryControlPlaneStore(),
      usage,
      now: () => new Date("2026-12-26T00:00:00Z"),
      newCorrelationId: () => "corr-123",
    });
    await control.register(sampleWorker("categorizer", "categorize"));
    const assignment = await control.assign(ownerA, "categorize", ["categorizer"]);

    expect(assignment.correlationId).toBe("corr-123");
    expect(assignment.companyId).toBe("company-a");
    expect(assignment.workerId).toBe("categorizer");

    await control.charge(ownerA, assignment, {
      kind: "categorize",
      model: "safe-model",
      tokensIn: 100,
      tokensOut: 20,
      costMicroUsd: 7,
      reviewMinutes: 0,
      outcome: "accepted",
      dataClass: "customer-financial",
    });

    const rows = await usage.forCompany("company-a");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      companyId: "company-a",
      jobId: "corr-123",
      workerId: "categorizer",
      activity: "categorize",
      model: "safe-model",
    });
  });
});

describe("step 29 public API / webhooks (failing-first spec)", () => {
  it("an API key for company A gets nothing from company B, a revoked key is refused at once, and a key without a role's scope can't call that tool", async () => {
    const keys = new ApiKeys({ store: memoryApiKeyStore(), now: () => new Date("2026-12-26T00:00:00Z") });
    const limiter = new RateLimiter(60, 60_000, () => new Date("2026-12-26T00:00:00Z"));

    const issuedA = await keys.issue(ownerA, { role: "viewer", scopes: ["read_books"] });
    const issuedB = await keys.issue(ownerB, { role: "owner", scopes: ["read_books", "record_expense"] });

    const seenCompanies: string[] = [];
    const tools = {
      door: {} as any,
      caseFile: {
        async status(caller: Caller) {
          seenCompanies.push(caller.companyId);
          return { open: true, pendingQuestion: null, records: 0 };
        },
      } as any,
      approvals: { decide: async () => ({}) } as any,
      now: () => new Date("2026-12-26T00:00:00Z"),
    };

    // Company A key reads company A's own data (tenant comes from key).
    const okA = await handlePublicApi(
      {
        method: "POST",
        path: "/api/v1/tools/get_close_status",
        headers: { authorization: `Bearer ${issuedA.key}` },
        body: JSON.stringify({ period: "2026-12" }),
      },
      { keys, limiter, tools },
    );
    expect(okA.status).toBe(200);
    expect((okA.body as any).period).toBe("2026-12");

    // Company B key gets company B's data, never A's.
    const okB = await handlePublicApi(
      {
        method: "POST",
        path: "/api/v1/tools/get_close_status",
        headers: { authorization: `Bearer ${issuedB.key}` },
        body: JSON.stringify({ period: "2026-12" }),
      },
      { keys, limiter, tools },
    );
    expect(okB.status).toBe(200);
    expect(seenCompanies).toEqual(["company-a", "company-b"]);

    // A key without the needed scope cannot call a tool outside its scope.
    const outOfScope = await handlePublicApi(
      {
        method: "POST",
        path: "/api/v1/tools/record_expense",
        headers: { authorization: `Bearer ${issuedA.key}` },
        body: JSON.stringify({
          supplier: "Flour Co",
          date: "2026-12-01",
          amount: "10.00",
          currency: "USD",
          category: "supplies",
          receiptSha256: "a".repeat(64),
        }),
      },
      { keys, limiter, tools },
    );
    expect(outOfScope.status).toBe(403);

    // Revoked key is refused at once.
    await keys.revoke(ownerA, issuedA.id);
    const revoked = await handlePublicApi(
      {
        method: "POST",
        path: "/api/v1/tools/get_close_status",
        headers: { authorization: `Bearer ${issuedA.key}` },
        body: JSON.stringify({ period: "2026-12" }),
      },
      { keys, limiter, tools },
    );
    expect(revoked.status).toBe(401);
  });

  it("a webhook is signed, and a retried delivery is not acted on twice", async () => {
    const secret = "webhook-secret";
    const body = JSON.stringify({ id: "evt-1", type: "close.ready_to_approve", companyId: "company-a", payload: { period: "2026-12" }, at: "2026-12-26T00:00:00Z" });
    const signature = signWebhook(secret, body);

    expect(verifyWebhook(secret, body, signature)).toBe(true);
    expect(verifyWebhook(secret, body, "bad-signature")).toBe(false);

    const deliveredIds = new Set<string>();
    const sent: Array<{ url: string; headers: Record<string, string> }> = [];
    const deps = {
      secret,
      url: "https://example.test/webhook",
      attempts: 3,
      now: () => new Date("2026-12-26T00:00:01Z"),
      sender: async (_url: string, _body: string, headers: Record<string, string>) => {
        sent.push({ url: _url, headers });
        return { status: 200 };
      },
      delivered: {
        async has(id: string) {
          return deliveredIds.has(id);
        },
        async mark(id: string) {
          deliveredIds.add(id);
        },
      },
    };

    const event = { id: "evt-1", type: "close.ready_to_approve", companyId: "company-a", payload: { period: "2026-12" }, at: "2026-12-26T00:00:00Z" };
    const first = await deliverWebhook(event, deps);
    expect(first).toEqual({ delivered: true, attempts: 1 });
    expect(sent).toHaveLength(1);
    expect(sent[0].headers["x-signature"]).toBe(signWebhook(secret, JSON.stringify(event)));
    expect(sent[0].headers["x-event-id"]).toBe("evt-1");

    // Retried/replayed delivery must not be sent again.
    const second = await deliverWebhook(event, deps);
    expect(second).toEqual({ delivered: true, attempts: 0 });
    expect(sent).toHaveLength(1);
  });
});
