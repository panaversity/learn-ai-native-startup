// Step 29: governance. Role contracts checked in code on every tool call and
// Workflow start, a context planner with a token budget, and the routing report.

import type { Action } from "../core/roles.js";
import type { UsageRow } from "../usage/usage.js";
import type { WorkerDefinition } from "./control-plane.js";

export type ContractResult = { ok: true } | { ok: false; code: string; message: string };

/** What a worker may do is its definition's role contract, checked in code, never left to the model. */
export function checkContract(worker: WorkerDefinition, request: { tool: string; action: Action }): ContractResult {
  if (!worker.tools.includes(request.tool)) {
    return { ok: false, code: "tool-not-in-contract", message: `${worker.id} may not call ${request.tool}.` };
  }
  if (!worker.roleContract.actions.includes(request.action)) {
    return { ok: false, code: "action-not-in-contract", message: `${worker.id} may not ${request.action}.` };
  }
  return { ok: true };
}

/** A Workflow starts under the same contract as a tool call. */
export function checkWorkflowStart(worker: WorkerDefinition, action: Action): ContractResult {
  return checkContract(worker, { tool: "start_close", action });
}

export type PlannedContext = {
  sections: Array<{ name: "instructions" | "case" | "memory"; text: string; tokens: number }>;
  tokensUsed: number;
  budgetTokens: number;
  dropped: { caseRecords: number; memory: number };
};

/** A rough but consistent estimate: about four characters per token. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Plans what one assignment loads within its budget: the instructions first
 * (truncated only if they alone exceed it), then the newest case records, then memory.
 */
export function planContext(input: { instructions: string; caseRecords: string[]; memory: string[]; budgetTokens: number }): PlannedContext {
  if (input.budgetTokens <= 0) throw new Error("A context budget must be positive.");
  const sections: PlannedContext["sections"] = [];
  let used = 0;
  const take = (name: "instructions" | "case" | "memory", text: string): boolean => {
    const tokens = estimateTokens(text);
    if (used + tokens > input.budgetTokens) return false;
    sections.push({ name, text, tokens });
    used += tokens;
    return true;
  };

  let instructions = input.instructions;
  if (estimateTokens(instructions) > input.budgetTokens) {
    instructions = `${instructions.slice(0, input.budgetTokens * 4 - 3)}...`;
  }
  take("instructions", instructions);

  let droppedCase = 0;
  for (const record of [...input.caseRecords].reverse()) {
    if (!take("case", record)) droppedCase += 1;
  }
  let droppedMemory = 0;
  for (const row of [...input.memory].reverse()) {
    if (!take("memory", row)) droppedMemory += 1;
  }
  return { sections, tokensUsed: used, budgetTokens: input.budgetTokens, dropped: { caseRecords: droppedCase, memory: droppedMemory } };
}

export type RoutingReport = {
  calls: number;
  costMicroUsd: number;
  fallbacks: number;
  byWorker: Record<string, { calls: number; costMicroUsd: number }>;
  byModel: Record<string, { calls: number; costMicroUsd: number }>;
  byActivity: Record<string, { calls: number; costMicroUsd: number }>;
  byDataClass: Record<string, { calls: number; costMicroUsd: number }>;
};

/** Per week: calls and cost by worker, model, activity and data class, and every fallback. */
export function routingReport(rows: UsageRow[]): RoutingReport {
  const report: RoutingReport = { calls: rows.length, costMicroUsd: 0, fallbacks: 0, byWorker: {}, byModel: {}, byActivity: {}, byDataClass: {} };
  const add = (group: Record<string, { calls: number; costMicroUsd: number }>, key: string, cost: number) => {
    const row = group[key] ?? { calls: 0, costMicroUsd: 0 };
    group[key] = { calls: row.calls + 1, costMicroUsd: row.costMicroUsd + cost };
  };
  for (const row of rows) {
    report.costMicroUsd += row.costMicroUsd;
    if (row.fallbackFrom) report.fallbacks += 1;
    add(report.byWorker, row.workerId ?? "unassigned", row.costMicroUsd);
    add(report.byModel, row.model, row.costMicroUsd);
    add(report.byActivity, row.activity ?? "unspecified", row.costMicroUsd);
    add(report.byDataClass, row.dataClass ?? "unspecified", row.costMicroUsd);
  }
  return report;
}
