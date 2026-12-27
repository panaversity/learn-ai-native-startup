// Step 25: usage rows, one per model call, with one correlation id per job that
// follows it through the worker, the Workflow, the MCP server and the logs.
// The company always comes from the caller, never from a row's input.

import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";

export const usageRowSchema = z
  .object({
    id: z.string(),
    companyId: z.string(),
    /** The correlation id of the job this call belongs to: one id follows the whole job. */
    jobId: z.string(),
    kind: z.enum(["categorize", "close", "answer", "review", "screen"]),
    model: z.string(),
    /** The worker and activity that did the work (step 29); older rows have neither. */
    workerId: z.string().optional(),
    activity: z.string().optional(),
    dataClass: z.enum(["public", "customer-financial", "personal"]).optional(),
    /** The model we fell back from, when the first choice was down. */
    fallbackFrom: z.string().optional(),
    tokensIn: z.number().int().min(0),
    tokensOut: z.number().int().min(0),
    costMicroUsd: z.number().int().min(0),
    reviewMinutes: z.number().min(0),
    /** Whether a person took the work as it was, changed it, or has not looked yet. */
    outcome: z.enum(["accepted", "corrected", "pending"]),
    at: z.string(),
  })
  .strict();

export type UsageRow = z.infer<typeof usageRowSchema>;

/** What a caller may record: no company, no id, no outcome of their choosing. */
export const usageInputSchema = usageRowSchema.omit({ id: true, companyId: true, at: true }).strict();
export type UsageInput = z.infer<typeof usageInputSchema>;

export interface UsageStore {
  append(row: UsageRow): Promise<void>;
  /** Forced row-level security in Neon; the in-memory store applies the same company filter. */
  forCompany(companyId: string): Promise<UsageRow[]>;
}

export function memoryUsageStore(): UsageStore {
  const rows: UsageRow[] = [];
  return {
    async append(row) {
      rows.push(usageRowSchema.parse(row));
    },
    async forCompany(companyId) {
      return rows.filter((row) => row.companyId === companyId);
    },
  };
}

export function newCorrelationId(): string {
  return `job-${randomUUID()}`;
}

/** One row per model call, written as the call happens. Returns the row's id. */
export async function recordUsage(caller: Caller, input: UsageInput, store: UsageStore, now: () => Date): Promise<string> {
  const parsed = usageInputSchema.parse(input);
  const row: UsageRow = { id: `usage-${randomUUID()}`, companyId: caller.companyId, ...parsed, at: now().toISOString() };
  await store.append(row);
  return row.id;
}

export function readOwnUsage(caller: Caller, store: UsageStore): Promise<UsageRow[]> {
  return store.forCompany(caller.companyId);
}

/** The share of finished work a person accepted without correcting it (the baseline). */
export function verifiedAutonomyRate(rows: UsageRow[]): number {
  const accepted = rows.filter((row) => row.outcome === "accepted").length;
  const corrected = rows.filter((row) => row.outcome === "corrected").length;
  const judged = accepted + corrected;
  if (judged === 0) throw new Refused("no-judged-work", "No work has been accepted or corrected yet.");
  return (accepted / judged) * 100;
}
