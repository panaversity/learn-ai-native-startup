// Step 38: the dashboard service. It assembles a screen from approved parts only.
// The model's input is a layout (part + query + order); every value below comes
// from DashboardData, fetched on the server as the signed-in person.

import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import { MAX_SCREEN_PAYLOAD_BYTES } from "../screens/review.js";
import {
  layoutSchema,
  PART_QUERIES,
  periodSchema,
  type CloseStatus,
  type DashboardPart,
  type DashboardPayload,
  type DataQuery,
  type LayoutEntry,
  type MonthlyCost,
  type OpenQuestion,
  type PartName,
  type PartValue,
  type SupplierSpend,
} from "./types.js";

/**
 * The server-side data port. Each method receives the verified caller (never a
 * company from the model) and must scope every read to `caller.companyId`.
 * The money figures are computed with exact money by the port, not from text.
 */
export type DashboardData = {
  closeStatus(caller: Caller, period: string): Promise<CloseStatus>;
  openQuestions(caller: Caller): Promise<OpenQuestion[]>;
  /** null when no usage is recorded in this deployment: say so, never show a made-up number. */
  monthlyCost(caller: Caller): Promise<MonthlyCost | null>;
  /** null when the books cannot be read here: say so, never show a made-up number. */
  spendBySupplier(caller: Caller, period: string): Promise<SupplierSpend | null>;
};

export type DashboardDeps = {
  data: DashboardData;
  companyName: (companyId: string) => Promise<string>;
  now: () => Date;
};

export function memoryDashboardData(seed?: Partial<{
  close: CloseStatus;
  questions: OpenQuestion[];
  cost: MonthlyCost;
  spend: SupplierSpend;
}>): DashboardData {
  const close = seed?.close ?? { open: true, pendingQuestion: null, records: 0 };
  const questions = seed?.questions ?? [];
  const cost = seed?.cost ?? { currency: "PKR", thisMonth: "0.00", lastMonth: "0.00", delta: "0.00", jobs: 0, series: [] };
  const spend = seed?.spend ?? { currency: "PKR", rows: [] };
  return {
    async closeStatus() {
      return close;
    },
    async openQuestions() {
      return questions;
    },
    async monthlyCost() {
      return cost;
    },
    async spendBySupplier() {
      return spend;
    },
  };
}

async function fetchValue(part: PartName, query: DataQuery, caller: Caller, period: string, data: DashboardData): Promise<PartValue> {
  if (part === "status_board" && query === "close_status") {
    const status = await data.closeStatus(caller, period);
    return {
      heading: `Close status for ${period}`,
      rows: [
        { label: "Close", value: status.open ? "open" : "closed", state: status.open ? "open" : "done" },
        { label: "Pending question", value: status.pendingQuestion ?? "none", state: status.pendingQuestion ? "waiting" : "done" },
        { label: "Records in the case file", value: String(status.records), state: "done" },
      ],
    };
  }
  if (part === "comparison" && query === "monthly_cost") {
    const cost = await data.monthlyCost(caller);
    if (!cost) return { heading: "Monthly cost", unavailable: "No usage is recorded for this deployment yet." };
    return {
      heading: "Monthly cost",
      left: { label: "This month", value: `${cost.thisMonth} ${cost.currency}` },
      right: { label: "Last month", value: `${cost.lastMonth} ${cost.currency}` },
      delta: `${cost.delta} ${cost.currency}`,
    };
  }
  if (part === "breakdown" && query === "spend_by_supplier") {
    const spend = await data.spendBySupplier(caller, period);
    if (!spend) return { heading: `Spend by supplier for ${period}`, unavailable: "The books cannot be read in this deployment yet." };
    const total = spend.rows.reduce((sum, row) => sum + Number(row.amount), 0);
    return {
      heading: `Spend by supplier for ${period}`,
      unit: spend.currency,
      entries: spend.rows.map((row) => ({
        label: row.supplier,
        value: `${row.amount} ${spend.currency}`,
        // Display only: the exact figure is `amount`; a share is never used to move money.
        share: total > 0 ? `${Math.round((Number(row.amount) / total) * 100)}%` : "0%",
      })),
    };
  }
  if (part === "trend" && query === "monthly_cost") {
    const cost = await data.monthlyCost(caller);
    if (!cost) return { heading: "Cost by week", unavailable: "No usage is recorded for this deployment yet." };
    return {
      heading: "Cost by week",
      unit: cost.currency,
      points: cost.series.map((point) => ({ label: point.label, value: point.value })),
    };
  }
  if (part === "list" && query === "open_questions") {
    const questions = await data.openQuestions(caller);
    return {
      heading: "Open questions",
      items: questions.map((question, index) => ({
        id: `${question.matterId}#${index}`,
        label: question.question,
        detail: `Period ${question.period}`,
        tool: "review_open_questions" as const,
        period: question.period,
      })),
    };
  }
  if (part === "total" && query === "close_status") {
    const status = await data.closeStatus(caller, period);
    return {
      heading: "Records in the case file",
      value: String(status.records),
      source: "The case file, for your company",
    };
  }
  if (part === "total" && query === "monthly_cost") {
    const cost = await data.monthlyCost(caller);
    if (!cost) return { heading: "Cost this month", unavailable: "No usage is recorded for this deployment yet." };
    return {
      heading: "Cost this month",
      value: `${cost.thisMonth} ${cost.currency}`,
      source: `Usage rows, ${cost.jobs} jobs`,
    };
  }
  // Unreachable through the approved list; a refusal, never a guess.
  throw new Refused("part-not-approved", `The ${part} part may not show ${query}.`);
}

function utf8Bytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

/**
 * Builds the dashboard from a layout the model chose. The layout is validated
 * against the approved lists, every value is fetched on the server, and the
 * payload is kept within budget: overflowing cards are dropped and counted,
 * never truncated mid-text.
 */
export async function buildDashboard(
  caller: Caller,
  rawLayout: unknown,
  rawPeriod: unknown,
  deps: DashboardDeps,
): Promise<DashboardPayload> {
  const layout = layoutSchema.safeParse(rawLayout);
  if (!layout.success) {
    throw new Refused("invalid-layout", "The layout must be one to six cards, each an approved part with an approved data query.");
  }
  const period = periodSchema.safeParse(rawPeriod);
  if (!period.success) throw new Refused("invalid-period", "period must look like 2026-11.");

  const base = {
    company: await deps.companyName(caller.companyId),
    period: period.data,
    asOf: deps.now().toISOString(),
  };
  const kept: DashboardPart[] = [];
  for (const entry of layout.data as LayoutEntry[]) {
    if (!PART_QUERIES[entry.part].includes(entry.query)) {
      throw new Refused("part-not-approved", `The ${entry.part} part may not show ${entry.query}.`);
    }
    const value = await fetchValue(entry.part, entry.query, caller, period.data, deps.data);
    const candidate: DashboardPart = { part: entry.part, query: entry.query, value };
    const tryKept = [...kept, candidate];
    if (utf8Bytes({ ...base, parts: tryKept, moreParts: layout.data.length - tryKept.length }) > MAX_SCREEN_PAYLOAD_BYTES) break;
    kept.push(candidate);
  }
  return { ...base, parts: kept, moreParts: layout.data.length - kept.length };
}

export function dashboardPayloadBytes(payload: DashboardPayload): number {
  return utf8Bytes(payload);
}

/** The complete text answer behind every generated screen. */
export function dashboardTextAnswer(payload: DashboardPayload): string {
  const lines = [`Dashboard for ${payload.company}, ${payload.period}, as of ${payload.asOf}.`];
  for (const part of payload.parts) {
    const value = part.value;
    lines.push(`- ${value.heading}`);
    if ("unavailable" in value) {
      lines.push(`  not available: ${value.unavailable}`);
    } else if ("entries" in value) {
      if (value.entries.length === 0) lines.push("  nothing recorded");
      for (const entry of value.entries) lines.push(`  ${entry.label}: ${entry.value} (${entry.share})`);
    } else if ("rows" in value) {
      for (const row of value.rows) lines.push(`  ${row.label}: ${row.value} (${row.state})`);
    } else if ("left" in value) {
      lines.push(`  ${value.left.label}: ${value.left.value}; ${value.right.label}: ${value.right.value}; change: ${value.delta}`);
    } else if ("points" in value) {
      lines.push(`  ${value.points.map((point) => `${point.label}: ${point.value}`).join(", ") || "no points yet"} (${value.unit})`);
    } else if ("items" in value) {
      if (value.items.length === 0) lines.push("  nothing open");
      for (const item of value.items) lines.push(`  ${item.id}: ${item.label} (${item.detail}). Open the review screen with review_open_questions for ${item.period}.`);
    } else {
      lines.push(`  ${value.value} (source: ${value.source})`);
    }
  }
  if (payload.moreParts > 0) lines.push(`${payload.moreParts} more card(s) did not fit; ask for less at a time.`);
  return lines.join("\n");
}
