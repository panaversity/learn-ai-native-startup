// Every tool, defined ONCE. The worker (step 18) and the MCP server (step 21)
// both call this registry: a fix or a test lands in both faces.

import { z } from "zod";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import { formatMoney, money } from "../core/money.js";
import { can, type Action } from "../core/roles.js";
import type { CaseFile } from "../casefile/case-file.js";
import type { Door } from "../dsor/door.js";
import type { ApprovalService } from "../worker/approvals.js";
import type { ConfirmationService } from "../confirmations/confirmations.js";
import type { Tasks } from "../tasks/tasks.js";
import { searchAnswerSchema, type SearchService } from "../search/service.js";
import type { SkillsService } from "../skills/service.js";
import { privateSkillSchema, privateSkillsSchema } from "../skills/types.js";
import {
  DASHBOARD_SCREEN_MIME,
  DASHBOARD_SCREEN_URI,
  buildDashboard,
  dashboardTextAnswer,
  layoutSchema,
  periodSchema,
  type DashboardDeps,
} from "../dashboard/index.js";
import {
  reviewPayloadSchema,
  reviewTextAnswer,
  submitReview,
  buildReviewPayload,
  saveReviewDraft,
  type ReviewAction,
  type ReviewDeps,
  type ScreenDraftStore,
} from "../screens/review.js";

export type ScreenDeps = {
  drafts: ScreenDraftStore;
  companyName: (companyId: string) => Promise<string>;
  suggest?: ReviewDeps["suggest"];
  pendingIntent?: ReviewDeps["pendingIntent"];
};

export type ToolDeps = {
  door: Door;
  caseFile: CaseFile;
  approvals: ApprovalService;
  now: () => Date;
  screens?: ScreenDeps;
  tasks?: Tasks;
  confirmations?: ConfirmationService;
  search?: SearchService;
  skills?: SkillsService;
  /** Step 38: the dashboard data port, wired by the deployment. Absent means not configured. */
  dashboard?: Omit<DashboardDeps, "now">;
  /**
   * Step 37: the paid check, set by the deployment. It is called once on the one
   * action that costs money to serve (starting a close); absent means not wired yet.
   */
  paidCheck?: (caller: Caller) => Promise<void>;
};

export type ToolDefinition = {
  name: string;
  description: string;
  input: z.ZodType;
  output: z.ZodType;
  annotations: { readOnlyHint: boolean; destructiveHint: boolean };
  action: Action;
  /** A screen-only tool: not shown to the model, still checked on every call. */
  hiddenFromModel?: boolean;
  /** The MCP App screen this tool's result points to. */
  screen?: { resourceUri: string; mimeType: string };
  handle: (caller: Caller, input: unknown, deps: ToolDeps) => Promise<unknown>;
};

export function defineTool<S extends z.ZodType, O extends z.ZodType>(tool: {
  name: string;
  description: string;
  input: S;
  output: O;
  annotations: { readOnlyHint: boolean; destructiveHint: boolean };
  action: Action;
  hiddenFromModel?: boolean;
  screen?: { resourceUri: string; mimeType: string };
  handle: (caller: Caller, input: z.infer<S>, deps: ToolDeps) => Promise<z.infer<O>>;
}): ToolDefinition {
  return {
    name: tool.name,
    description: tool.description,
    input: tool.input,
    output: tool.output,
    annotations: tool.annotations,
    action: tool.action,
    ...(tool.hiddenFromModel ? { hiddenFromModel: true } : {}),
    ...(tool.screen ? { screen: tool.screen } : {}),
    handle: (caller, input, deps) => tool.handle(caller, tool.input.parse(input), deps),
  };
}

const period = z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM, for example 2026-11");
const currency = z.enum(["PKR", "USD"]);

const getCloseStatus = defineTool({
  name: "get_close_status",
  description:
    "Read the state of one month's close for the caller's shop: whether it is open, the pending question, and how many records the case file holds. Use it when the user asks where the close stands. It never changes anything.",
  input: z.object({ period }).strict(),
  output: z.object({
    period: z.string(),
    open: z.boolean(),
    pendingQuestion: z.string().nullable(),
    records: z.number(),
  }),
  annotations: { readOnlyHint: true, destructiveHint: false },
  action: "read_books",
  async handle(caller, input, deps) {
    const status = await deps.caseFile.status(caller, input.period);
    return { period: input.period, ...status };
  },
});

const listOpenQuestions = defineTool({
  name: "list_open_questions",
  description:
    "List every question the worker is waiting on, across the caller's shop's matters. Use it before answering questions or when the user asks what is waiting. Each item names its matter so answer_question can use it.",
  input: z.object({}).strict(),
  output: z.array(z.object({ matterId: z.string(), period: z.string(), question: z.string() })),
  annotations: { readOnlyHint: true, destructiveHint: false },
  action: "read_books",
  async handle(caller, _input, deps) {
    return deps.caseFile.openQuestions(caller);
  },
});

const answerQuestion = defineTool({
  name: "answer_question",
  description:
    "Record the shop owner's answer to an open question in the case file. Use it only with the owner's own words, after list_open_questions gave you the matterId. It records the answer as confirmed by a person; it never guesses one.",
  input: z.object({ matterId: z.string().min(1), answer: z.string().min(1).max(2000) }).strict(),
  output: z.object({ recorded: z.string() }),
  annotations: { readOnlyHint: false, destructiveHint: false },
  action: "answer_question",
  async handle(caller, input, deps) {
    // A retry after a crash carries the same matter and words: the key makes it one record.
    const record = await deps.caseFile.record(
      caller,
      input.matterId,
      {
        kind: "claim",
        text: `owner answered: ${input.answer}`,
        channel: "human-confirmed",
        occurredAt: deps.now().toISOString(),
      },
      { idempotencyKey: `answer:${input.matterId}:${input.answer}` },
    );
    return { recorded: record.id };
  },
});

const recordExpense = defineTool({
  name: "record_expense",
  description:
    "Record one expense in the shop's books through the governed door, with its receipt hash as evidence. Use it when the owner says a payment happened. The amount is a decimal string with at most two places. It may come back refused (approval needed) or outcome_unknown (never a success).",
  input: z
    .object({
      supplier: z.string().min(1).max(200),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
      amount: z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, "A decimal amount, for example 4250.00"),
      currency,
      category: z.string().min(1),
      receiptSha256: z.string().regex(/^[a-f0-9]{64}$/, "The SHA-256 of the receipt file"),
    })
    .strict(),
  output: z.object({
    status: z.enum(["committed", "refused", "outcome_unknown"]),
    evidenceId: z.string().optional(),
    code: z.string().optional(),
    message: z.string(),
  }),
  annotations: { readOnlyHint: false, destructiveHint: true },
  action: "record_expense",
  async handle(caller, input, deps) {
    const amount = money(input.amount, input.currency);
    const outcome = await deps.door.execute(
      caller,
      {
        kind: "post_entries",
        entries: [{ date: input.date, description: input.supplier, amountMinor: amount.amountMinor, currency: input.currency, category: input.category }],
      },
      `expense:${input.receiptSha256}`,
    );
    if (outcome.status === "committed") return { status: outcome.status, evidenceId: outcome.evidenceId, message: "Recorded through the door." };
    if (outcome.status === "refused") return { status: outcome.status, code: outcome.code, message: outcome.reason };
    return { status: outcome.status, message: "The outcome is unknown; do not retry blindly. Reconcile first." };
  },
});

const approveClose = defineTool({
  name: "approve_close",
  description:
    "Approve a pending close action by its intent id. Only an owner or a reviewer may call it. In the chat faces this is the reviewer's own signed-in act; the worker never approves for them. It is destructive: it lets a posting proceed. The first call asks for a confirmation and changes nothing; call it again with the sealed requestState, or with the fallback code in an app that cannot show a form.",
  input: z.object({ intentId: z.string().min(1), requestState: z.string().min(1).optional(), confirmationCode: z.string().min(1).optional() }).strict(),
  output: z.union([
    z.object({ approved: z.string() }),
    z.object({
      needsConfirmation: z.literal(true),
      question: z.string(),
      requestState: z.string(),
      fallbackCode: z.string(),
      expiresAt: z.string(),
    }),
  ]),
  annotations: { readOnlyHint: false, destructiveHint: true },
  action: "approve_close",
  async handle(caller, input, deps) {
    if (!deps.confirmations) throw new Error("Confirmations are not configured in this deployment.");
    const args = { intentId: input.intentId };
    if (!input.requestState && !input.confirmationCode) {
      const requested = await deps.confirmations.request(caller, "approve_close", args, `Approve close action ${input.intentId}? This lets a posting proceed.`);
      return { needsConfirmation: true as const, ...requested };
    }
    if (input.requestState) await deps.confirmations.confirm(caller, input.requestState, "approve_close", args);
    if (input.confirmationCode) await deps.confirmations.confirmByCode(caller, input.confirmationCode, "approve_close", args);
    const outcome = await deps.door.execute(caller, { kind: "approve", intentId: input.intentId }, `approve:${input.intentId}`);
    if (outcome.status !== "committed") throw new Error(`The approval did not commit (${outcome.status}).`);
    return { approved: input.intentId };
  },
});

const startClose = defineTool({
  name: "start_close",
  description:
    "Start one month's close as a long-running task and return its handle at once. Use it when the user asks to start or run the close. Follow it with get_job_status, or the Tasks extension where the app supports it. Starting the same month twice finds the first task.",
  input: z.object({ period }).strict(),
  output: z.object({ taskId: z.string(), status: z.string(), period: z.string(), detail: z.string(), pollWith: z.literal("get_job_status") }),
  annotations: { readOnlyHint: false, destructiveHint: false },
  action: "start_close",
  async handle(caller, input, deps) {
    if (!deps.tasks) throw new Error("Tasks are not configured in this deployment.");
    return deps.tasks.start(caller, input.period);
  },
});

const getJobStatus = defineTool({
  name: "get_job_status",
  description:
    "Report the status of one month's close by period: the same answer the Tasks extension gives, for apps without it. Use it after start_close, or when the user asks where the close is.",
  input: z.object({ period }).strict(),
  output: z.object({ taskId: z.string(), status: z.string(), period: z.string(), detail: z.string(), pollWith: z.literal("get_job_status") }),
  annotations: { readOnlyHint: true, destructiveHint: false },
  action: "read_books",
  async handle(caller, input, deps) {
    if (!deps.tasks) throw new Error("Tasks are not configured in this deployment.");
    return deps.tasks.getJobStatus(caller, input.period);
  },
});

const OWNER_ONLY_CATEGORIES = ["payroll"];

const askBooks = defineTool({
  name: "ask_books",
  description:
    "Answer one financial question from the caller's own books, using one of a fixed set of typed queries. The code computes the totals exactly; the model never does the arithmetic. Every answer names its period, its as-of date and the entries behind it, and abstains rather than guess. A viewer sees totals only, without owner-only lines such as payroll.",
  input: z
    .object({
      query: z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("spend_by_category"), period, category: z.string().min(1) }).strict(),
        z.object({ kind: z.literal("spend_by_supplier"), period, supplier: z.string().min(1) }).strict(),
        z.object({ kind: z.literal("compare_periods"), a: period, b: period }).strict(),
      ]),
    })
    .strict(),
  output: z.object({
    period: z.string(),
    asOf: z.string(),
    total: z.string(),
    entries: z.array(z.object({ id: z.string(), date: z.string(), description: z.string(), amount: z.string() })),
    hiddenOwnerOnlyLines: z.number(),
    abstained: z.boolean(),
    note: z.string(),
  }),
  annotations: { readOnlyHint: true, destructiveHint: false },
  action: "read_books",
  async handle(caller, input, deps) {
    const query = input.query;
    if (query.kind === "compare_periods") {
      const a = await sumPeriod(caller, query.a, deps);
      const b = await sumPeriod(caller, query.b, deps);
      return {
        period: `${query.a} vs ${query.b}`,
        asOf: deps.now().toISOString(),
        total: `${query.a}: ${a.total}; ${query.b}: ${b.total}`,
        entries: [...a.entries, ...b.entries],
        hiddenOwnerOnlyLines: a.hidden + b.hidden,
        abstained: false,
        note: "Two periods compared. Each side is computed in code.",
      };
    }
    const result = await sumPeriod(caller, query.period, deps, (row) =>
      query.kind === "spend_by_category" ? row.description !== "" && rowCategory(row) === query.category : row.description.toLowerCase().includes(query.supplier.toLowerCase()),
    );
    return {
      period: query.period,
      asOf: deps.now().toISOString(),
      total: result.total,
      entries: result.entries,
      hiddenOwnerOnlyLines: result.hidden,
      abstained: result.abstained,
      note: result.note,
    };
  },
});

// The category is carried in the description's suffix in the sample data ("... [5100]"),
// because the port's read row has no category yet. A later step reads the books' own field.
function rowCategory(row: { description: string }): string {
  const match = /\[([^\]]+)\]$/.exec(row.description);
  return match?.[1] ?? "uncategorized";
}

async function sumPeriod(
  caller: Caller,
  period: string,
  deps: ToolDeps,
  filter?: (row: { id: string; date: string; description: string; amountMinor: bigint; currency: string }) => boolean,
): Promise<{ total: string; entries: Array<{ id: string; date: string; description: string; amount: string }>; hidden: number; abstained: boolean; note: string }> {
  const now = deps.now();
  const thisMonth = now.toISOString().slice(0, 7);
  if (period > thisMonth) {
    return { total: "PKR 0.00", entries: [], hidden: 0, abstained: true, note: `${period} has not happened yet: nothing to answer from.` };
  }
  const rows = await deps.door.readTransactions(caller, period);
  let hidden = 0;
  const entries: Array<{ id: string; date: string; description: string; amount: string }> = [];
  // One total per currency: two currencies are never summed into one number.
  const totals = new Map<string, bigint>();
  for (const row of rows) {
    if (!filter || filter(row)) {
      // A viewer never sees owner-only lines (payroll); the owner does.
      if (caller.role !== "owner" && OWNER_ONLY_CATEGORIES.includes(rowCategory(row))) {
        hidden += 1;
        continue;
      }
      totals.set(row.currency, (totals.get(row.currency) ?? 0n) + row.amountMinor);
      entries.push({ id: row.id, date: row.date, description: row.description, amount: formatMoney({ amountMinor: row.amountMinor, currency: row.currency === "USD" ? "USD" : "PKR" }) });
    }
  }
  const total = [...totals.entries()]
    .map(([code, amountMinor]) => formatMoney({ amountMinor, currency: code === "USD" ? "USD" : "PKR" }))
    .join(" + ") || formatMoney({ amountMinor: 0n, currency: "PKR" });
  const mixed = totals.size > 1;
  return {
    total,
    entries,
    hidden,
    abstained: mixed,
    note: mixed
      ? `This period has ${totals.size} currencies (${[...totals.keys()].join(", ")}): each is totalled exactly and they are never summed into one number.`
      : hidden > 0
        ? `${hidden} owner-only line(s) hidden from a non-owner; the total leaves them out too.`
        : rows.length === 0
          ? "No entries in this period."
          : "Computed in code from the entries listed.",
  };
}

function screenDeps(deps: ToolDeps): ReviewDeps {
  if (!deps.screens) throw new Error("The review screen is not configured in this deployment.");
  return { caseFile: deps.caseFile, now: deps.now, ...deps.screens };
}

const reviewActions = z
  .array(z.object({ itemId: z.string().min(1), decision: z.enum(["accept", "correct"]), answer: z.string().max(2000).optional() }).strict())
  .min(1)
  .max(50);

const reviewOpenQuestions = defineTool({
  name: "review_open_questions",
  description:
    "Open the review screen for one month's close: the open questions, each with the worker's suggestion, where the person accepts or corrects them. Use it when the user asks what needs them for a month. It also returns a complete text answer for apps without screens. It changes nothing until the person submits.",
  input: z.object({ period }).strict(),
  output: z.object({ text: z.string(), payload: reviewPayloadSchema }),
  annotations: { readOnlyHint: true, destructiveHint: false },
  action: "read_books",
  screen: { resourceUri: "ui://ledger-desk/review.html", mimeType: "text/html;profile=mcp-app" },
  async handle(caller, input, deps) {
    const payload = await buildReviewPayload(caller, input.period, screenDeps(deps));
    return { text: reviewTextAnswer(payload), payload };
  },
});

const submitReviewTool = defineTool({
  name: "submit_review",
  description:
    "Record the person's accepted or corrected answers from the review screen. Screen-only: not shown to the model. Every item is checked against the caller's own open questions and recorded as the person's act. No company or user id is accepted.",
  input: z.object({ period, actions: reviewActions }).strict(),
  output: z.object({ recorded: z.array(z.string()) }),
  annotations: { readOnlyHint: false, destructiveHint: false },
  action: "answer_question",
  hiddenFromModel: true,
  async handle(caller, input, deps) {
    return submitReview(caller, input.period, input.actions as ReviewAction[], screenDeps(deps));
  },
});

const saveReviewDraftTool = defineTool({
  name: "save_review_draft",
  description:
    "Save a half-finished review for this person in their own Durable Object, so it resumes in Claude or in ChatGPT. Screen-only: not shown to the model.",
  input: z.object({ period, actions: reviewActions }).strict(),
  output: z.object({ saved: z.number() }),
  annotations: { readOnlyHint: false, destructiveHint: false },
  action: "answer_question",
  hiddenFromModel: true,
  async handle(caller, input, deps) {
    return saveReviewDraft(caller, input.period, input.actions as ReviewAction[], screenDeps(deps));
  },
});

const searchDocuments = defineTool({
  name: "search_documents",
  description:
    "Search the caller's own uploaded documents (policies, rulings) by meaning and by words, plus the expert's approved knowledge rules. Every result cites its document and lines (a rule cites its document and version). Below the threshold it says plainly that the documents don't answer and offers the reviewer, instead of guessing. It never returns another company's documents and accepts no company id.",
  input: z.object({ query: z.string().min(1).max(500) }).strict(),
  output: searchAnswerSchema,
  annotations: { readOnlyHint: true, destructiveHint: false },
  action: "read_books",
  async handle(caller, input, deps) {
    if (!deps.search) throw new Error("Search is not configured in this deployment.");
    return deps.search.search(caller, input);
  },
});

const listSkills = defineTool({
  name: "list_skills",
  description:
    "List the approved skills available to the caller: the shared method of the firm plus the caller's own company's rules. A draft is never listed. The answer is caller-specific and marked private. It accepts no company or user id.",
  input: z.object({}).strict(),
  output: privateSkillsSchema,
  annotations: { readOnlyHint: true, destructiveHint: false },
  action: "read_books",
  async handle(caller, _input, deps) {
    if (!deps.skills) throw new Error("Skills are not configured in this deployment.");
    return deps.skills.list(caller);
  },
});

const getSkill = defineTool({
  name: "get_skill",
  description:
    "Load one approved skill's full method by its id and scope (shared or company). The company's own skill is served only to that company; a draft is never served. The answer is caller-specific and marked private.",
  input: z.object({ skillId: z.string().min(1).max(61), scope: z.enum(["shared", "company"]) }).strict(),
  output: privateSkillSchema,
  annotations: { readOnlyHint: true, destructiveHint: false },
  action: "read_books",
  async handle(caller, input, deps) {
    if (!deps.skills) throw new Error("Skills are not configured in this deployment.");
    return deps.skills.get(caller, input.skillId, input.scope);
  },
});

const showDashboard = defineTool({
  name: "show_dashboard",
  description:
    "Show a dashboard for the caller's own shop, built only from approved parts: status_board, comparison, trend, list and figure. You choose the LAYOUT only - which approved part shows which approved data query, and in what order - never a value, a company or a permission; the server fetches every value as the signed-in person. Use it when the request needs a view no fixed screen answers. Each part takes one to six cards. It never changes anything.",
  input: z.object({ period: periodSchema, layout: layoutSchema }).strict(),
  output: z.object({ text: z.string(), payload: z.unknown() }),
  annotations: { readOnlyHint: true, destructiveHint: false },
  action: "read_books",
  screen: { resourceUri: DASHBOARD_SCREEN_URI, mimeType: DASHBOARD_SCREEN_MIME },
  async handle(caller, input, deps) {
    if (!deps.dashboard) throw new Error("Dashboard is not configured in this deployment.");
    const payload = await buildDashboard(caller, input.layout, input.period, { ...deps.dashboard, now: deps.now });
    return { text: dashboardTextAnswer(payload), payload };
  },
});

export const TOOLS: ToolDefinition[] = [
  getCloseStatus,
  listOpenQuestions,
  answerQuestion,
  recordExpense,
  approveClose,
  askBooks,
  startClose,
  getJobStatus,
  reviewOpenQuestions,
  submitReviewTool,
  saveReviewDraftTool,
  searchDocuments,
  listSkills,
  getSkill,
  showDashboard,
];

export function toolByName(name: string): ToolDefinition | undefined {
  return TOOLS.find((tool) => tool.name === name);
}

export type ToolResult =
  | { ok: true; data: unknown }
  | { ok: false; error: { code: string; message: string; next: string } };

/** The one place tools are called: role check from the one table, input validation, output validation. */
export async function callTool(name: string, caller: Caller, rawInput: unknown, deps: ToolDeps): Promise<ToolResult> {
  const tool = toolByName(name);
  if (!tool) {
    return { ok: false, error: { code: "unknown-tool", message: `No tool named ${name}.`, next: `Use one of: ${TOOLS.map((t) => t.name).join(", ")}.` } };
  }
  if (!can(caller.role, tool.action)) {
    return { ok: false, error: { code: "forbidden", message: `The ${caller.role} role may not ${tool.action}.`, next: "Ask an owner for a role that may." } };
  }
  // Starting work is the one place that costs money to serve: check it once here,
  // so the worker, the MCP server and the public API all get the same rule.
  if (tool.action === "start_close" && deps.paidCheck) {
    try {
      await deps.paidCheck(caller);
    } catch (error) {
      if (error instanceof Refused) {
        return { ok: false, error: { code: error.code, message: error.message, next: "Pay or renew through the payment link, then start again." } };
      }
      throw error;
    }
  }
  const input = tool.input.safeParse(rawInput);
  if (!input.success) {
    return {
      ok: false,
      error: { code: "invalid-input", message: input.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; "), next: "Fix the fields named and call it again." },
    };
  }
  try {
    const data = await tool.handle(caller, input.data, deps);
    return { ok: true, data: tool.output.parse(data) };
  } catch (error) {
    // Fail closed, with nothing internal in the message.
    if (error instanceof Refused) {
      return { ok: false, error: { code: error.code, message: error.message, next: "Change what it names, or ask an owner for the right role." } };
    }
    return { ok: false, error: { code: "tool-error", message: "The tool could not finish.", next: "Try again, or ask for the job's status." } };
  }
}
