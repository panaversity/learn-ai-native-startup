// Why: writes the usage rows that belong to no other transaction: a model's answer, and an AI app's call.
import type { AssistantMessage } from "@earendil-works/pi-ai";
import { coordinator } from "./coordinator.ts";
import { database } from "./db.ts";
import { logFailure, logJob } from "./log.ts";
import { ACTIVITIES, type Activity, fallbackOf } from "./platform/models.ts";
import type { Assigned } from "./platform/workers.ts";
import { insertUsage, type Usage } from "./usage.ts";

/** Writes a row on its own. If the database is away, the queue tries again, and the work itself goes on. */
export async function recordUsage(env: Env, companyId: string, row: Usage): Promise<void> {
  try {
    await database(env.DATABASE_URL).tx(companyId, (q) => insertUsage(q, companyId, row));
  } catch (error) {
    logFailure("a usage row will be written later", error, row.correlationId);
    await env.EVENTS.send({ kind: "usage", companyId, row });
  }
}

/** One answer of the model, also one that failed: we may pay for that too. */
export async function recordModelCall(env: Env, companyId: string, job: { correlationId: string; job: string }, message: AssistantMessage, by?: Assigned["by"] & { activity: Activity }, work = "message"): Promise<void> {
  const { input, output, cacheRead, cacheWrite, cost } = message.usage;
  const used = input + output + cacheRead + cacheWrite > 0;
  const tokens = { model: `${message.provider}/${message.model}`, input, cacheRead, cacheWrite, output, costUsd: used && cost.total === 0 ? null : cost.total };
  logJob("model.call", { companyId, ...job, ...tokens, stop: message.stopReason, fallback: fallbackOf(message) });
  await recordUsage(env, companyId, { key: `model:${crypto.randomUUID()}`, ...job, part: "model", work, tokens, ...(by && { by: { ...by, data: ACTIVITIES[by.activity].data.join("+"), fallback: fallbackOf(message) } }) });
  // A model without a price isn't free: it counts as a dear answer, so that it can't use up more than the budget unseen.
  await coordinator(env).charge(companyId, tokens.costUsd ?? 0.05).catch((error: unknown) => logFailure("a model call wasn't taken off the budget", error, job.correlationId));
}
