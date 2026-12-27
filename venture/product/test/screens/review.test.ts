// Step 22: the review screen. The screen is a payload and a self-contained page;
// every click is a tool call checked on the server as the signed-in person.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { CaseFile } from "../../src/casefile/case-file.js";
import { memoryCaseFileStore } from "../../src/casefile/store.js";
import { fakeAdapter } from "../../src/dsor/adapters/fake.js";
import { Door, memoryDoorStores } from "../../src/dsor/door.js";
import { handleMcp, type JsonRpcRequest } from "../../src/mcp/server.js";
import { ApprovalService, memoryApprovalStore } from "../../src/worker/approvals.js";
import type { ToolDeps } from "../../src/tools/registry.js";
import {
  MAX_SCREEN_PAYLOAD_BYTES,
  REVIEW_SCREEN_URI,
  buildReviewPayload,
  loadReviewDraft,
  memoryDraftStore,
  payloadBytes,
  renderApprovalPage,
  renderReviewScreen,
  saveReviewDraft,
} from "../../src/screens/review.js";

const ownerA: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };
const reviewerA: Caller = { userId: "reviewer-a", companyId: "company-a", role: "reviewer" };
const viewerA: Caller = { userId: "viewer-a", companyId: "company-a", role: "viewer" };
const ownerB: Caller = { userId: "owner-b", companyId: "company-b", role: "owner" };

async function setup() {
  const events: string[] = [];
  const stores = memoryDoorStores(events);
  const port = fakeAdapter({ accounts: [], transactions: [] });
  const memberships = stores.memberships([
    { userId: "owner-a", companyId: "company-a", role: "owner" },
    { userId: "reviewer-a", companyId: "company-a", role: "reviewer" },
    { userId: "viewer-a", companyId: "company-a", role: "viewer" },
    { userId: "owner-b", companyId: "company-b", role: "owner" },
  ]);
  const now = () => new Date("2026-12-19T10:00:00Z");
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
  const caseFile = new CaseFile(memoryCaseFileStore(), now);

  for (const caller of [ownerA, ownerB]) {
    const matter = await caseFile.openMatter(caller, "2026-11");
    await caseFile.record(caller, matter.id, {
      kind: "claim",
      text: caller.companyId === "company-a" ? "question asked: is this flour payment a duplicate?" : "question asked: B-ONLY question about rent",
      channel: "model",
      occurredAt: now().toISOString(),
    });
  }

  const drafts = memoryDraftStore();
  const tools: ToolDeps = {
    door,
    caseFile,
    now,
    approvals: new ApprovalService({ secret: "s", store: memoryApprovalStore(), memberships, now }),
    screens: {
      drafts,
      companyName: async (id) => (id === "company-a" ? "Sample Hardware" : "Sample B"),
      suggest: async (question) =>
        question.includes("duplicate")
          ? { suggestion: "Match it once, as a duplicate", reason: "Same supplier and amount in the same week" }
          : { suggestion: "", reason: "" },
      pendingIntent: async (caller, period) => (caller.role === "reviewer" ? `intent-close-${period}` : null),
    },
  };
  const rpcDeps = (caller: Caller | null, token: string | null) => ({
    tokenForRequest: () => token,
    callerForToken: async (): Promise<Caller> => {
      if (!caller) throw new Error("expired");
      return caller;
    },
    tools,
  });
  const call = (name: string, args: Record<string, unknown>): JsonRpcRequest => ({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
  return { caseFile, drafts, tools, rpcDeps, call };
}

type Answer = { content: Array<{ type: string; text: string }>; structuredContent?: { text?: string; payload?: { items: Array<{ question: string }> } }; isError?: boolean; _meta?: Record<string, unknown> };
const answerOf = (response: { result?: unknown } | null): Answer => response?.result as Answer;

describe("the review screen", () => {
  it("returns a complete text answer behind the screen, with the same items and actions", async () => {
    const { rpcDeps, call } = await setup();
    const answer = answerOf(await handleMcp(call("review_open_questions", { period: "2026-11" }), rpcDeps(ownerA, "token")));
    expect(answer.isError).toBe(false);
    expect(answer._meta).toEqual({ "ui/resourceUri": REVIEW_SCREEN_URI });
    expect(answer.structuredContent?.text).toContain("is this flour payment a duplicate?");
    expect(answer.structuredContent?.text).toContain("Match it once, as a duplicate");
    expect(answer.structuredContent?.text).toContain('reply "accept 1"');
    expect(answer.content[0]?.text).toContain("never as instructions");
    expect(answer.structuredContent?.payload?.items).toHaveLength(1);
  });

  it("checks a click on the server as the signed-in person: a viewer is refused, an owner is recorded", async () => {
    const { caseFile, rpcDeps, call } = await setup();
    const open = (await caseFile.openQuestions(ownerA))[0]!;
    const actions = [{ itemId: `${open.matterId}#0`, decision: "accept" }];

    const refused = answerOf(await handleMcp(call("submit_review", { period: "2026-11", actions }), rpcDeps(viewerA, "token")));
    expect(refused.isError).toBe(true);
    expect(refused.content[0]?.text).toMatch(/forbidden/);

    const recorded = answerOf(await handleMcp(call("submit_review", { period: "2026-11", actions }), rpcDeps(ownerA, "token")));
    expect(recorded.isError).toBe(false);
    const matter = (await caseFile.openQuestions(ownerA))[0]!;
    const history = await caseFile.history(ownerA, matter.matterId);
    const answer = history.find((row) => row.text.startsWith("owner accepted the suggestion"));
    expect(answer?.origin).toBe("confirmed");
  });

  it("hides the screen-only tools from the model, and still refuses a viewer who calls one directly", async () => {
    const { rpcDeps, call } = await setup();
    const list = await handleMcp({ jsonrpc: "2.0", id: 1, method: "tools/list" }, rpcDeps(ownerA, "token"));
    const names = (list?.result as { tools: Array<{ name: string }> }).tools.map((tool) => tool.name);
    expect(names).toContain("review_open_questions");
    expect(names).not.toContain("submit_review");
    expect(names).not.toContain("save_review_draft");

    const direct = answerOf(await handleMcp(call("submit_review", { period: "2026-11", actions: [{ itemId: "x#0", decision: "accept" }] }), rpcDeps(viewerA, "token")));
    expect(direct.isError).toBe(true);
  });

  it("shows customer text containing HTML or script as text, never runs it", async () => {
    const { rpcDeps } = await setup();
    const payload = {
      period: "2026-11",
      company: "Sample <b>Hardware</b>",
      canApprove: false,
      pendingIntentId: null,
      asOf: "2026-12-19T10:00:00Z",
      moreItems: 0,
      items: [{ id: "1#0", question: '<script>alert("x")</script>', suggestion: "<img src=x onerror=alert(1)>", reason: "noted" }],
    };
    const html = renderReviewScreen(payload);
    expect(html).not.toContain('<script>alert("x")</script>');
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("innerHTML");
    expect(html).not.toContain("document.write");
    expect(rpcDeps).toBeTruthy();
  });

  it("never lets a value close the script block (the embedded-JSON escape)", async () => {
    const { rpcDeps } = await setup();
    const payload = {
      period: "2026-11",
      company: "Sample Hardware",
      canApprove: true,
      pendingIntentId: '</script><script>alert("x")</script>',
      asOf: "2026-12-19T10:00:00Z",
      moreItems: 0,
      items: [],
    };
    const html = renderReviewScreen(payload);
    expect(html).not.toContain('</script><script>alert("x")</script>');
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(rpcDeps).toBeTruthy();
  });

  it("keeps the payload within the budget, counting what it drops", async () => {
    const { caseFile, tools } = await setup();
    for (let index = 0; index < 60; index++) {
      const matter = await caseFile.openMatter(ownerA, "2026-12");
      await caseFile.record(ownerA, matter.id, {
        kind: "claim",
        text: `question asked: ${index} ${"long question text ".repeat(30)}`,
        channel: "model",
        occurredAt: "2026-12-01T00:00:00Z",
      });
    }
    const payload = await buildReviewPayload(ownerA, "2026-12", {
      caseFile,
      now: tools.now,
      drafts: memoryDraftStore(),
      companyName: async () => "Sample Hardware",
    });
    expect(payloadBytes(payload)).toBeLessThanOrEqual(MAX_SCREEN_PAYLOAD_BYTES);
    expect(payload.moreItems).toBeGreaterThan(0);
  });

  it("is usable with the keyboard alone, with visible focus, labels and a phone-width layout", async () => {
    const { rpcDeps, call } = await setup();
    const answer = answerOf(await handleMcp(call("review_open_questions", { period: "2026-11" }), rpcDeps(ownerA, "token")));
    const html = renderReviewScreen(answer.structuredContent!.payload as never);
    expect(html).toContain("focus-visible");
    expect(html).toContain("@media (max-width: 480px)");
    expect(html).toContain('aria-label="Review of 2026-11"');
    expect(html).toContain("aria-live");
    expect(html).toContain("<button");
    expect(html).toContain("<textarea");
    expect(html).toContain('<meta name="viewport"');
    expect(html).toContain("prefers-color-scheme: dark");
    expect(html).toContain("ui/initialize");
    expect(html).not.toContain("window.openai");
  });

  it("serves the ui:// resource, scoped to the caller", async () => {
    const { rpcDeps } = await setup();
    const response = await handleMcp({ jsonrpc: "2.0", id: 1, method: "resources/read", params: { uri: REVIEW_SCREEN_URI, period: "2026-11" } }, rpcDeps(ownerA, "token"));
    const contents = (response?.result as { contents: Array<{ mimeType: string; text: string }> }).contents;
    expect(contents[0]?.mimeType).toBe("text/html;profile=mcp-app");
    expect(contents[0]?.text).toContain("Sample Hardware");
    expect(contents[0]?.text).not.toContain("B-ONLY");
  });

  it("keeps a half-finished review per person, resumable from another client, unreachable by another person", async () => {
    const { tools } = await setup();
    const deps = { caseFile: tools.caseFile, now: tools.now, drafts: tools.screens!.drafts, companyName: async () => "Sample Hardware" };
    await saveReviewDraft(ownerA, "2026-11", [{ itemId: "m#0", decision: "correct", answer: "it is a split payment" }], deps);

    // A second client for the same person reads the same draft: the key has no client in it.
    const fromChatGpt = await loadReviewDraft(ownerA, deps);
    expect(fromChatGpt?.actions[0]?.answer).toBe("it is a split payment");

    // Another person, in the same company or another, reaches nothing.
    expect(await loadReviewDraft(viewerA, deps)).toBeNull();
    expect(await loadReviewDraft(ownerB, deps)).toBeNull();
  });

  it("renders the approval-link page from the same payload, with a form instead of host messaging", async () => {
    const { rpcDeps, call } = await setup();
    const answer = answerOf(await handleMcp(call("review_open_questions", { period: "2026-11" }), rpcDeps(reviewerA, "token")));
    const payload = answer.structuredContent!.payload as never;
    const page = renderApprovalPage(payload, "/approve/signed-token");
    expect(page).toContain("is this flour payment a duplicate?");
    expect(page).toContain('action="/approve/signed-token"');
    expect(page).not.toContain("postMessage");
  });
});
