// Why: how a close is started once, and how people's answers reach it.
import { UNPAID } from "../billing/plans.ts";
import { coordinator } from "../coordinator.ts";
import { conversationName } from "../conversations.ts";
import { database } from "../db.ts";
import { openDoor } from "../doors.ts";
import type { Caller } from "../dsor/port.ts";
import { assign } from "../platform/workers.ts";
import { unpaid } from "../tenant.ts";
import { ENDED, PROCESS, type Status } from "./case-file.ts";

export type CloseParams = { companyId: string; memberId: string; period: string; run: number; correlationId: string; workerVersion?: number };
export type Started = { started: boolean; id: string; status: Status | "refused" | "unpaid"; correlationId?: string };

/** The company, the month and the run, and then a random part: an AI app holds this ID, and nobody may guess another.
 *  It is written down before it is used, so starting twice finds the first. Cloudflare allows no colons and 100 characters. */
export const processId = (companyId: string, period: string, run: number) => `company_${companyId}_close_${period}_${run}_`;
const random = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

/** Starts the month's close. A month that ended without closing starts again as its next run, unless `again` is false.
 *  The job takes the correlation ID of what started it: a message, or an app's call. */
export async function startClose(env: Env, caller: Caller, period: string, { again = true, correlationId = crypto.randomUUID() as string, byPerson = true } = {}): Promise<Started> {
  const allowed = await openDoor(env).read(caller, "start_close", async () => true);
  if (allowed.status !== "OK") return { started: false, id: "", status: "refused" };
  if (await coordinator(env).paused(caller.companyId)) return { started: false, id: "", status: "stopped" };

  if (await unpaid(env, caller.companyId, "start_close")) {
    await openDoor(env).refuse(caller, "start_close", ...UNPAID);
    return { started: false, id: "", status: "unpaid" };
  }

  // First write down that we are starting. If we crash before the process exists, the next call finishes the job.
  const matter = await database(env.DATABASE_URL).tx(caller.companyId, async (q) => {
    const closer = await assign(q, caller.companyId, "close");
    if (!closer) return null;
    await q("INSERT INTO matters (company_id, matter_id, member_id, status) VALUES ($1, $2, $3, 'starting') ON CONFLICT DO NOTHING", [caller.companyId, period, caller.memberId]);
    if (again) await q("UPDATE matters SET run = run + 1, status = 'starting', member_id = $1 WHERE matter_id = $2 AND status = ANY($3)", [caller.memberId, period, ENDED]);
    const m = (await q<{ run: number; status: Status; member_id: string }>("SELECT run, status, member_id FROM matters WHERE matter_id = $1", [period]))[0]!;
    const taken = await q("SELECT 1 FROM jobs WHERE correlation_id = $1", [correlationId]); // one message may start two months
    await q("INSERT INTO jobs (company_id, job_id, matter_id, run, member_id, status, correlation_id, by_person, worker, worker_version) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) ON CONFLICT DO NOTHING", [caller.companyId, processId(caller.companyId, period, m.run) + random(), period, m.run, m.member_id, m.status, taken.length ? crypto.randomUUID() : correlationId, byPerson, closer.by.worker, closer.by.workerVersion]);
    const [job] = await q<{ job_id: string; correlation_id: string; worker_version: number }>("SELECT job_id, correlation_id, worker_version FROM jobs WHERE matter_id = $1 AND run = $2", [period, m.run]);
    return { ...m, id: job!.job_id, correlationId: job!.correlation_id, workerVersion: job!.worker_version };
  });
  if (!matter) return { started: false, id: "", status: "stopped" }; // the shop paused the worker that closes months
  const { id } = matter;
  if (matter.status !== "starting") return { started: false, id, status: matter.status, correlationId: matter.correlationId };
  try {
    await env.MONTHLY_CLOSE.create({ id, retention: { successRetention: "7 days", errorRetention: "30 days" }, params: { companyId: caller.companyId, memberId: matter.member_id, period, run: matter.run, correlationId: matter.correlationId, workerVersion: matter.workerVersion } satisfies CloseParams });
    return { started: true, id, status: "starting", correlationId: matter.correlationId };
  } catch (error) {
    // It may exist already: a crash after creating it, or another call a moment ago.
    if (await exists(env, id)) return { started: false, id, status: "starting", correlationId: matter.correlationId };
    throw error;
  }
}

const exists = (env: Env, id: string) => env.MONTHLY_CLOSE.get(id).then(() => true, () => false);

/** Wakes a process. It carries nothing: the process reads what was said from the database. */
async function wake(env: Env, id: string, type: "answers" | "review"): Promise<void> {
  const process = await env.MONTHLY_CLOSE.get(id);
  const { status } = await process.status();
  if (status !== "complete" && status !== "errored" && status !== "terminated") await process.sendEvent({ type, payload: {} });
}

type Answered = { taken: true; /** The close that asked. */ correlationId?: string } | { taken: false; reason: string };

/** The owner's answer to a question a process asked. It moves on once every question has its answer. */
async function answerProcess(env: Env, caller: Caller, questionId: string, text: string): Promise<Answered> {
  const allowed = await openDoor(env).read(caller, "answer_question", async () => true);
  if (allowed.status !== "OK") return { taken: false, reason: allowed.reason };
  const asked = await database(env.DATABASE_URL).tx(caller.companyId, async (q) => {
    const [row] = await q<{ conversation_id: string }>(
      "UPDATE questions SET status = 'answered', answer = $1, answered_at = now() WHERE question_id = $2 AND status = 'waiting' AND conversation_id LIKE 'process:%' RETURNING conversation_id", [text.slice(0, 2000), questionId]);
    if (!row) return null;
    const id = row.conversation_id.slice(PROCESS.length);
    // Locked before counting. Two answers at the same moment each saw the other's question still open, and nobody woke the close.
    const [job] = await q<{ correlation_id: string }>("SELECT correlation_id FROM jobs WHERE job_id = $1 FOR UPDATE", [id]);
    const left = await q("SELECT 1 FROM questions WHERE conversation_id = $1 AND status = 'waiting'", [row.conversation_id]);
    return { id, done: left.length === 0, ...(job && { correlationId: job.correlation_id }) };
  });
  if (!asked) return { taken: false, reason: "This question isn't waiting for an answer" };
  if (asked.done) await wake(env, asked.id, "answers");
  return { taken: true, ...(asked.correlationId && { correlationId: asked.correlationId }) };
}

/** The owner's answer, from any channel, to a question from a process or from a conversation. */
export async function answerQuestion(env: Env, caller: Caller, questionId: string, text: string): Promise<Answered> {
  const [q] = await database(env.DATABASE_URL).tx(caller.companyId, (sql) => sql<{ conversation_id: string }>("SELECT conversation_id FROM questions WHERE question_id = $1", [questionId]));
  if (!q) return { taken: false, reason: "There is no such question" };
  if (q.conversation_id.startsWith(PROCESS)) return answerProcess(env, caller, questionId, text);
  const allowed = await openDoor(env).read(caller, "answer_question", async () => true);
  if (allowed.status !== "OK") return { taken: false, reason: allowed.reason };
  return env.CLOSEBOOK_WORKER.getByName(conversationName(caller.companyId, q.conversation_id)).answer(caller.memberId, questionId, text);
}

/** Somebody left or changed role. Whatever they started or must sign looks again now, and not when its time runs out. */
export async function wakeForPerson(env: Env, companyId: string, memberId: string): Promise<void> {
  const jobs = await database(env.DATABASE_URL).tx(companyId, (q) => q<{ job_id: string }>(
    `SELECT job_id FROM jobs j WHERE NOT status = ANY($1) AND (member_id = $2 OR EXISTS
      (SELECT 1 FROM proposals p WHERE p.conversation_id = $3 || j.job_id AND p.reviewer_id = $2 AND p.status IN ('PENDING', 'APPROVED')))`, [[...ENDED, "closed"], memberId, PROCESS]));
  for (const { job_id: id } of jobs) {
    await wake(env, id, "answers");
    await wake(env, id, "review");
  }
}

export const reviewed = (env: Env, conversationId: string) => wake(env, conversationId.slice(PROCESS.length), "review");
