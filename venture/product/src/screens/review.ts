// Step 22: the review screen. The server sends a small, typed payload; the screen
// renders it as text (never as code), follows the host's theme, and every click is
// a tool call checked on the server as the signed-in person. A complete text answer
// sits behind the screen for apps that show none.

import { z } from "zod";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import type { CaseFile } from "../casefile/case-file.js";

/** The screen's payload budget: the data sent to the page, in UTF-8 bytes. */
export const MAX_SCREEN_PAYLOAD_BYTES = 16 * 1024;

/** The `ui://` resource the review screen is served as. */
export const REVIEW_SCREEN_URI = "ui://ledger-desk/review.html";
export const REVIEW_SCREEN_MIME = "text/html;profile=mcp-app";

export const reviewItemSchema = z
  .object({
    id: z.string(),
    question: z.string(),
    suggestion: z.string(),
    reason: z.string(),
  })
  .strict();

export const reviewPayloadSchema = z
  .object({
    period: z.string().regex(/^\d{4}-\d{2}$/),
    company: z.string().min(1),
    canApprove: z.boolean(),
    /** The one close intent waiting for a decision, or null: the screen never invents one. */
    pendingIntentId: z.string().nullable(),
    items: z.array(reviewItemSchema),
    moreItems: z.number().int().min(0),
    asOf: z.string(),
  })
  .strict();

export type ReviewItem = z.infer<typeof reviewItemSchema>;
export type ReviewPayload = z.infer<typeof reviewPayloadSchema>;

export type ReviewAction = { itemId: string; decision: "accept" | "correct"; answer?: string };

export type ReviewDraft = { period: string; actions: ReviewAction[]; savedAt: string };

/**
 * A half-finished review is kept per company and person in their own Durable Object,
 * never per client, so it resumes in Claude or in ChatGPT.
 */
export interface ScreenDraftStore {
  load(key: string): Promise<ReviewDraft | null>;
  save(key: string, draft: ReviewDraft): Promise<void>;
}

export function memoryDraftStore(): ScreenDraftStore {
  const rows = new Map<string, ReviewDraft>();
  return {
    async load(key) {
      const row = rows.get(key);
      return row ? structuredClone(row) : null;
    },
    async save(key, draft) {
      rows.set(key, structuredClone(draft));
    },
  };
}

/** The object name comes from the verified company and person, never from tool input. */
export function draftKey(caller: Caller): string {
  return `org:${caller.companyId}:user:${caller.userId}`;
}

export type ReviewDeps = {
  caseFile: CaseFile;
  drafts: ScreenDraftStore;
  now: () => Date;
  /** The worker's suggestion for a question. A model may write it; the screen never computes it. */
  suggest?: (question: string) => Promise<{ suggestion: string; reason: string }>;
  /** The company's display name. Never an id. */
  companyName: (companyId: string) => Promise<string>;
  /** The close intent waiting for a decision, if any: the only thing the approve button may send. */
  pendingIntent?: (caller: Caller, period: string) => Promise<string | null>;
};

function utf8Bytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

/**
 * Builds the payload from the caller's own open questions, keeping it inside the
 * budget: a payload that would overflow drops items (counted in moreItems) rather
 * than sending everything or truncating text mid-way.
 */
export async function buildReviewPayload(caller: Caller, period: string, deps: ReviewDeps): Promise<ReviewPayload> {
  const questions = (await deps.caseFile.openQuestions(caller)).filter((row) => row.period === period);
  const items: ReviewItem[] = [];
  for (const [index, row] of questions.entries()) {
    const said = deps.suggest ? await deps.suggest(row.question) : { suggestion: "", reason: "" };
    items.push({
      id: `${row.matterId}#${index}`,
      question: row.question,
      suggestion: said.suggestion || "No suggestion: answer in your own words.",
      reason: said.reason || "The worker has not proposed one.",
    });
  }
  const canApprove = caller.role === "owner" || caller.role === "reviewer";
  const pendingIntentId = canApprove && deps.pendingIntent ? await deps.pendingIntent(caller, period) : null;
  const base = {
    period,
    company: await deps.companyName(caller.companyId),
    canApprove,
    pendingIntentId,
    asOf: deps.now().toISOString(),
  };
  // Keep what fits, newest first is not needed: the questions are already in order.
  let kept: ReviewItem[] = [];
  for (const item of items) {
    const tryKept = [...kept, item];
    if (utf8Bytes({ ...base, items: tryKept, moreItems: items.length - tryKept.length }) > MAX_SCREEN_PAYLOAD_BYTES) break;
    kept = tryKept;
  }
  return reviewPayloadSchema.parse({ ...base, items: kept, moreItems: items.length - kept.length });
}

export function payloadBytes(payload: ReviewPayload): number {
  return utf8Bytes(payload);
}

/** The complete text answer behind the screen: the same items and the same actions. */
export function reviewTextAnswer(payload: ReviewPayload): string {
  const lines = [
    `Review for ${payload.company}, ${payload.period}, as of ${payload.asOf}.`,
    payload.canApprove ? "You may approve this close." : "You may answer the questions; only an owner or reviewer may approve.",
  ];
  for (const [index, item] of payload.items.entries()) {
    lines.push(`${index + 1}. ${item.question}`);
    lines.push(`   Suggested: ${item.suggestion} (${item.reason})`);
    lines.push(`   Accept: reply "accept ${index + 1}". Correct: reply "correct ${index + 1}: <your answer>".`);
  }
  if (payload.moreItems > 0) lines.push(`${payload.moreItems} more question(s) are not on this screen; ask for the full list.`);
  lines.push(
    payload.canApprove && payload.pendingIntentId
      ? `Approve: reply "approve ${payload.pendingIntentId}" after every question is answered.`
      : "Nothing is waiting for approval from this answer.",
  );
  return lines.join("\n");
}

/**
 * Saves the person's half-finished review. The key comes from the caller, so one
 * person's draft can never overwrite another's, in any company.
 */
export async function saveReviewDraft(caller: Caller, period: string, actions: ReviewAction[], deps: ReviewDeps): Promise<{ saved: number }> {
  for (const action of actions) {
    if (action.decision === "correct" && !action.answer?.trim()) {
      throw new Refused("answer-required", "A correction needs the person's own answer.");
    }
  }
  await deps.drafts.save(draftKey(caller), { period, actions, savedAt: deps.now().toISOString() });
  return { saved: actions.length };
}

export async function loadReviewDraft(caller: Caller, deps: ReviewDeps): Promise<ReviewDraft | null> {
  return deps.drafts.load(draftKey(caller));
}

/**
 * Every accept or correct is recorded in the case file as the person's own act,
 * with the server-assigned origin, exactly once per item and answer.
 */
export async function submitReview(caller: Caller, period: string, actions: ReviewAction[], deps: ReviewDeps): Promise<{ recorded: string[] }> {
  if (actions.length === 0) throw new Refused("nothing-to-submit", "Choose at least one item.");
  const questions = (await deps.caseFile.openQuestions(caller)).filter((row) => row.period === period);
  const recorded: string[] = [];
  for (const action of actions) {
    const [matterId] = action.itemId.split("#");
    const row = questions.find((question) => question.matterId === matterId);
    if (!row) throw new Refused("not-found", "That item is not open for your company and period.");
    const text = action.decision === "accept" ? `owner accepted the suggestion: ${row.question}` : `owner corrected: ${action.answer}`;
    const record = await deps.caseFile.record(
      caller,
      matterId!,
      { kind: "claim", text, channel: "human-confirmed", occurredAt: deps.now().toISOString() },
      { idempotencyKey: `review:${matterId}:${action.decision}:${action.answer ?? ""}` },
    );
    recorded.push(record.id);
  }
  return { recorded };
}

/**
 * JSON for a <script> block: `<` is escaped, so a value containing `</script>`
 * can never close the block and inject another one.
 */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}

/** Escapes every text node: customer data is shown as text, never run as code. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * The screen as one self-contained HTML resource: standard MCP Apps messaging only
 * (ui/initialize, ui/notifications/*, tools/call through the host), the host's theme,
 * a phone-width layout, visible focus and screen-reader labels.
 */
export function renderReviewScreen(payload: ReviewPayload): string {
  reviewPayloadSchema.parse(payload);
  const items = payload.items
    .map(
      (item, index) => `
      <li class="item" data-item-id="${escapeHtml(item.id)}">
        <p class="question"><strong>${index + 1}.</strong> ${escapeHtml(item.question)}</p>
        <p class="suggestion">Suggested: ${escapeHtml(item.suggestion)} <span class="reason">(${escapeHtml(item.reason)})</span></p>
        <label>Your answer <textarea rows="2" data-answer="${escapeHtml(item.id)}" aria-label="Your answer to question ${index + 1}"></textarea></label>
        <div class="row">
          <button type="button" data-accept="${escapeHtml(item.id)}">Accept the suggestion</button>
          <button type="button" data-correct="${escapeHtml(item.id)}">Use my answer</button>
        </div>
      </li>`,
    )
    .join("");
  return `<!doctype html>
<html lang="en" data-theme="auto">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Review ${escapeHtml(payload.period)} - ${escapeHtml(payload.company)}</title>
<style>
  :root {
    color-scheme: light dark;
    --bg: var(--color-background-primary, #ffffff);
    --fg: var(--color-text-primary, #1a1a1a);
    --muted: var(--color-text-secondary, #5a5a5a);
    --accent: var(--color-accent, #0b6bcb);
    --border: var(--color-border, #d5d5d5);
  }
  [data-theme="dark"] { --bg: #16181c; --fg: #f2f2f2; --muted: #b8b8b8; --accent: #6fb3ff; --border: #3a3d44; }
  @media (prefers-color-scheme: dark) { [data-theme="auto"] { --bg: #16181c; --fg: #f2f2f2; --muted: #b8b8b8; --accent: #6fb3ff; --border: #3a3d44; } }
  body { margin: 0; padding: 16px; background: var(--bg); color: var(--fg); font: 15px/1.45 system-ui, sans-serif; }
  h1 { font-size: 1.1rem; margin: 0 0 4px; }
  .meta { color: var(--muted); margin: 0 0 12px; }
  ul { list-style: none; padding: 0; margin: 0; }
  .item { border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; margin: 0 0 10px; }
  .question, .suggestion { margin: 0 0 8px; }
  .reason { color: var(--muted); }
  textarea { width: 100%; box-sizing: border-box; margin: 4px 0 8px; font: inherit; color: inherit; background: transparent; border: 1px solid var(--border); border-radius: 6px; padding: 6px; }
  .row { display: flex; gap: 8px; flex-wrap: wrap; }
  button { font: inherit; padding: 6px 10px; border-radius: 6px; border: 1px solid var(--border); background: transparent; color: inherit; cursor: pointer; }
  button.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  button:focus-visible, textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  @media (max-width: 480px) { body { padding: 10px; } .row button { width: 100%; } }
</style>
</head>
<body>
<main aria-label="Review of ${escapeHtml(payload.period)}">
  <h1>Review ${escapeHtml(payload.period)}</h1>
  <p class="meta">${escapeHtml(payload.company)} · as of ${escapeHtml(payload.asOf)}${payload.moreItems > 0 ? ` · ${payload.moreItems} more not shown` : ""}</p>
  <ul>${items}</ul>
  <p id="status" role="status" aria-live="polite"></p>
  <button type="button" class="primary" id="submit">Submit review</button>
  ${payload.canApprove && payload.pendingIntentId ? '<button type="button" id="approve">Approve the close</button>' : ""}
</main>
<script>
  // Standard MCP Apps messaging only. No host-specific API, no direct fetch.
  const pending = new Map();
  let nextId = 1;
  function request(method, params) {
    return new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      window.parent.postMessage({ jsonrpc: "2.0", id, method, params }, "*");
    });
  }
  function notify(method, params) {
    window.parent.postMessage({ jsonrpc: "2.0", method, params }, "*");
  }
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent) return;
    const message = event.data;
    if (!message || message.jsonrpc !== "2.0") return;
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
    }
    if (message.method === "ui/notifications/tool-result" && message.params && message.params.hostContext) {
      const theme = message.params.hostContext.theme;
      if (theme === "dark" || theme === "light") document.documentElement.dataset.theme = theme;
    }
  });
  const chosen = new Map();
  document.querySelectorAll("[data-accept]").forEach((button) => {
    button.addEventListener("click", () => { chosen.set(button.dataset.accept, { decision: "accept" }); document.getElementById("status").textContent = "Accepted. Not sent yet."; });
  });
  document.querySelectorAll("[data-correct]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.correct;
      const answer = document.querySelector('[data-answer="' + CSS.escape(id) + '"]').value;
      if (!answer.trim()) { document.getElementById("status").textContent = "Write your answer first."; return; }
      chosen.set(id, { decision: "correct", answer });
      document.getElementById("status").textContent = "Correction noted. Not sent yet.";
    });
  });
  document.getElementById("submit").addEventListener("click", async () => {
    const actions = Array.from(chosen, ([itemId, action]) => Object.assign({ itemId }, action));
    if (actions.length === 0) { document.getElementById("status").textContent = "Nothing chosen yet."; return; }
    try {
      const result = await request("tools/call", { name: "submit_review", arguments: { period: ${jsonForScript(payload.period)}, actions } });
      document.getElementById("status").textContent = result && result.isError ? "The server refused: read the answer above." : "Review sent.";
    } catch (error) {
      document.getElementById("status").textContent = "Could not send: " + error.message;
    }
  });
  const approve = document.getElementById("approve");
  if (approve) approve.addEventListener("click", async () => {
    const result = await request("tools/call", { name: "approve_close", arguments: { intentId: ${jsonForScript(payload.pendingIntentId)} } });
    document.getElementById("status").textContent = result && result.isError ? "The server refused the approval." : "Approval sent.";
  });
  request("ui/initialize", { appInfo: { name: "ledger-desk-review", version: "0.1.0" }, appCapabilities: {} })
    .then(() => notify("ui/notifications/initialized", {}))
    .catch(() => { document.getElementById("status").textContent = "This app cannot talk to the host."; });
</script>
</body>
</html>`;
}

/**
 * The page behind the worker's signed approval link: the same review, rendered by
 * the same function's payload and item markup, with a form instead of host messaging.
 */
export function renderApprovalPage(payload: ReviewPayload, signedLink: string): string {
  reviewPayloadSchema.parse(payload);
  const items = payload.items
    .map((item, index) => `<li class="item"><p><strong>${index + 1}.</strong> ${escapeHtml(item.question)}</p><p class="suggestion">Suggested: ${escapeHtml(item.suggestion)} (${escapeHtml(item.reason)})</p></li>`)
    .join("");
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Approve ${escapeHtml(payload.period)}</title></head>
<body>
<main aria-label="Approval of ${escapeHtml(payload.period)}">
  <h1>Approve ${escapeHtml(payload.period)} - ${escapeHtml(payload.company)}</h1>
  <p>You opened this from a signed link. Sign in to the same company to decide.</p>
  <ul>${items}</ul>
  <form method="post" action="${escapeHtml(signedLink)}">
    <button type="submit" name="decision" value="approved">Approve</button>
    <button type="submit" name="decision" value="rejected">Reject</button>
  </form>
</main>
</body>
</html>`;
}
