// Why: MCP Tasks. An AI app holds a handle to a close that runs for days, and asks how it goes. We keep no task of our own.
import type { JobView } from "./closing/jobs.ts";
import { forModel } from "./tools/tool.ts";

export const TASKS = "io.modelcontextprotocol/tasks";
export const EVENTS = "io.modelcontextprotocol/events";

/** What the app said it can do, on this request. An older app says nothing. */
export type Abilities = { extensions?: Record<string, unknown>; elicitation?: { form?: object; url?: object } } | undefined;
export const knowsTasks = (a: Abilities) => a?.extensions?.[TASKS] !== undefined;
/** An empty object means forms too. */
export const canAsk = (a: Abilities) => !!a?.elicitation && (!!a.elicitation.form || !a.elicitation.url);

const waitsForPerson = (j: JobView) => j.status === "waiting_owner" || j.status === "waiting_review";

/** Questions and signatures go through tools, so a task never asks for input itself. */
export function asTask(j: JobView) {
  const task = { taskId: j.jobId, statusMessage: j.message, createdAt: j.startedAt, lastUpdatedAt: j.changedAt, ttlMs: null, pollIntervalMs: waitsForPerson(j) ? 300_000 : 5_000 };
  if (!j.ended) return { ...task, status: "working" as const };
  // What `start_close` would have answered, had it waited. A month that was sent back is an answer too, not an error.
  const data = { period: j.period, started: true, status: j.status, jobId: j.jobId };
  const content = forModel(j.message, { ...data, why: j.why }).map((text) => ({ type: "text" as const, text }));
  return { ...task, status: "completed" as const, result: { content, structuredContent: data, isError: j.status === "failed" } };
}
