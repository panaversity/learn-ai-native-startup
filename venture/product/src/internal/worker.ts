// Step 46: internal workers. Our own company is a tenant on our own platform, and
// our operations run as workers of that tenant.
//
// A role contract is the limit, checked in code on every case, never left to the
// model: what the worker may do alone, what it must escalate, to whom (by role) and
// how fast. A case that leaves the contract is handed to the named role with the
// reason recorded; a worker with no one to hand it to refuses and does nothing.
//
// The internal tenant is the caller's company. A case carries no company id, and
// every record is written under the company the caller signed in to.

import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";

// --- The contract -----------------------------------------------------------

export const escalationChannelSchema = z.enum(["approval-link", "email", "chat"]);
export type EscalationChannel = z.infer<typeof escalationChannelSchema>;

/** One step of an escalation path: a role, how it is reached, and how fast it must answer. */
export const escalationTargetSchema = z
  .object({
    /** The person to reach, by role (for example "the finance reviewer"), never a name. */
    role: z.string().trim().min(1).max(80),
    channel: escalationChannelSchema,
    respondWithinMinutes: z.number().int().positive().max(7 * 24 * 60),
  })
  .strict();
export type EscalationTarget = z.infer<typeof escalationTargetSchema>;

/** The path in order: the first step is who gets the case, later steps are fallbacks. */
export const escalationPathSchema = z.object({ steps: z.array(escalationTargetSchema).min(1).max(3) }).strict();
export type EscalationPath = z.infer<typeof escalationPathSchema>;

/** Why a case went to a person. Generic on purpose: a contract chooses which ones stop it. */
export const reasonCodeSchema = z.enum(["routine", "out-of-scope", "over-limit", "needs-person", "personal-data", "legal", "unclear"]);
export type ReasonCode = z.infer<typeof reasonCodeSchema>;

/** A reason the dispatcher itself adds when the model's answer cannot be trusted. */
export type EscalationReason = ReasonCode | "model-unreadable";

/** The limits of one worker: what it may do alone, what always stops it, and who it reaches. */
export const roleContractSchema = z
  .object({
    job: z.string().trim().min(1).max(2000),
    /** The action names it may take with no person. Anything else escalates. */
    mayDoAlone: z.array(z.string().trim().min(1).max(80)).min(1),
    /** The reason codes that always go to a person, even when the action is allowed. */
    mustEscalate: z.array(reasonCodeSchema).min(1),
    /** Who gets a case that leaves the contract. Null only while the founder has not named them. */
    escalation: escalationPathSchema.nullable(),
  })
  .strict();
export type RoleContract = z.infer<typeof roleContractSchema>;

/** A worker of our own company: an id, a name, and its role contract. */
export const internalWorkerSchema = roleContractSchema
  .extend({
    id: z.string().regex(/^[a-z][a-z0-9-]{1,40}$/),
    name: z.string().trim().min(1).max(100),
  })
  .strict();
export type InternalWorker = z.infer<typeof internalWorkerSchema>;

/**
 * Registers a worker only with a real escalation path. The schema alone allows null
 * (a founder may not have named the role yet); this gate refuses to register one.
 */
export function defineInternalWorker(input: unknown): InternalWorker {
  const worker = internalWorkerSchema.parse(input);
  if (!worker.escalation || worker.escalation.steps.length === 0) {
    throw new Refused("no-escalation-target", `${worker.id} has no escalation path: name a role, a channel and a time.`);
  }
  return worker;
}

/** The contract in one line, for a log or the control plane. */
export function describeWorker(worker: InternalWorker): string {
  const path = worker.escalation
    ? worker.escalation.steps.map((step) => `${step.role} by ${step.channel} within ${step.respondWithinMinutes} min`).join(", then ")
    : "none named: anything outside the contract refuses";
  return `${worker.name} (${worker.id}): ${worker.job} May do alone: ${worker.mayDoAlone.join(", ")}. Must escalate: ${worker.mustEscalate.join(", ")}. Path: ${path}.`;
}

// --- The model, as a proposal only ------------------------------------------

export type ModelRequest = { workerId: string; caseId: string; subject: string; text: string };

/** What the model says about a case. It proposes; the contract decides. */
export const modelAnswerSchema = z
  .object({
    action: z.string().trim().min(1).max(80),
    reasonCode: reasonCodeSchema,
    why: z.string().trim().min(1).max(2000),
  })
  .strict();
export type ModelAnswer = z.infer<typeof modelAnswerSchema>;

export interface ModelPort {
  answer(request: ModelRequest): Promise<unknown>;
}

/**
 * The fake model of the keyless tests: one recorded answer per case id, returned as
 * it was recorded and validated by the dispatcher like any model answer.
 */
export function recordedModel(answers: Readonly<Record<string, unknown>>): ModelPort {
  return {
    async answer(request) {
      if (!(request.caseId in answers)) throw new Error(`No recorded answer for case ${request.caseId}.`);
      return answers[request.caseId];
    },
  };
}

// --- A case -----------------------------------------------------------------

export const internalCaseSchema = z
  .object({
    caseId: z.string().trim().min(1).max(120),
    subject: z.string().trim().min(1).max(200),
    text: z.string().trim().min(1).max(20_000),
  })
  .strict();
export type InternalCase = z.infer<typeof internalCaseSchema>;

/**
 * A case carries no company. A company id smuggled in under any of these names is
 * refused by name; the strict schema refuses every other extra field.
 */
function parseCase(input: unknown): InternalCase {
  if (input && typeof input === "object") {
    for (const key of ["companyId", "company_id", "tenantId", "tenant_id"] as const) {
      if (key in input) {
        throw new Refused("company-in-input", `A case carries no company id (${key}): the internal tenant comes from the caller.`);
      }
    }
  }
  return internalCaseSchema.parse(input);
}

// --- Escalation -------------------------------------------------------------

export type Escalation = {
  id: string;
  /** The internal tenant: the caller's company. */
  companyId: string;
  workerId: string;
  caseId: string;
  to: EscalationTarget;
  /** When the named role must have answered: the stated time, not a hope. */
  dueAt: string;
  reasonCode: EscalationReason;
  why: string;
  at: string;
};

/** Hands a case to a person. The approval mechanism in deploy is the real channel. */
export interface EscalationStore {
  handOff(escalation: Escalation): Promise<void>;
  /** Forced row-level security in Neon; the in-memory store applies the same company filter. */
  forCompany(companyId: string): Promise<Escalation[]>;
}

export function memoryEscalationStore(): EscalationStore {
  const rows: Escalation[] = [];
  return {
    async handOff(escalation) {
      rows.push(escalation);
    },
    async forCompany(companyId) {
      return rows.filter((row) => row.companyId === companyId);
    },
  };
}

// --- Dispatch ---------------------------------------------------------------

export type DispatchDeps = {
  model: ModelPort;
  escalations: EscalationStore;
  now: () => Date;
  newId?: () => string;
};

export type DispatchOutcome =
  | { kind: "done"; companyId: string; workerId: string; caseId: string; action: string; at: string }
  | { kind: "escalated"; companyId: string; workerId: string; caseId: string; escalation: Escalation; at: string };

export type ContractVerdict = { ok: true; action: string } | { ok: false; reasonCode: EscalationReason; why: string };

/** The one check: the contract's lists, never the model's confidence. */
export function checkRoleContract(worker: InternalWorker, answer: ModelAnswer): ContractVerdict {
  if (worker.mustEscalate.includes(answer.reasonCode)) {
    return { ok: false, reasonCode: answer.reasonCode, why: answer.why };
  }
  if (!worker.mayDoAlone.includes(answer.action)) {
    return { ok: false, reasonCode: "out-of-scope", why: `${answer.action} is not in ${worker.id}'s contract. ${answer.why}` };
  }
  return { ok: true, action: answer.action };
}

/**
 * Runs one case. Inside the contract it runs (the recorded answer is the model);
 * outside it, it goes to the first escalation step with the reason recorded. With no
 * target it refuses, and nothing is done or recorded as done.
 */
export async function dispatch(caller: Caller, worker: InternalWorker, input: unknown, deps: DispatchDeps): Promise<DispatchOutcome> {
  const internalCase = parseCase(input);
  const at = deps.now().toISOString();
  const raw = await deps.model.answer({
    workerId: worker.id,
    caseId: internalCase.caseId,
    subject: internalCase.subject,
    text: internalCase.text,
  });
  const parsed = modelAnswerSchema.safeParse(raw);
  const verdict: ContractVerdict = parsed.success
    ? checkRoleContract(worker, parsed.data)
    : { ok: false, reasonCode: "model-unreadable", why: "The model's answer did not match the answer schema, so it cannot be trusted." };

  if (verdict.ok) {
    return { kind: "done", companyId: caller.companyId, workerId: worker.id, caseId: internalCase.caseId, action: verdict.action, at };
  }

  const step = worker.escalation?.steps[0];
  if (!step) {
    throw new Refused("no-escalation-target", `${worker.id} has no one to escalate ${internalCase.caseId} to; nothing was done.`);
  }
  const escalation: Escalation = {
    id: `escalation-${deps.newId?.() ?? randomUUID()}`,
    companyId: caller.companyId,
    workerId: worker.id,
    caseId: internalCase.caseId,
    to: { ...step },
    dueAt: new Date(deps.now().getTime() + step.respondWithinMinutes * 60_000).toISOString(),
    reasonCode: verdict.reasonCode,
    why: verdict.why,
    at,
  };
  await deps.escalations.handOff(escalation);
  return { kind: "escalated", companyId: caller.companyId, workerId: worker.id, caseId: internalCase.caseId, escalation, at };
}

// --- The queue --------------------------------------------------------------

export type QueuedCase = {
  id: string;
  /** The internal tenant, from the caller who queued it. */
  companyId: string;
  workerId: string;
  case: InternalCase;
  state: "queued" | "done" | "escalated";
  enqueuedAt: string;
};

export interface InternalQueueStore {
  enqueue(row: QueuedCase): Promise<void>;
  /** The oldest queued case for one company and worker: a company never sees another's. */
  next(companyId: string, workerId: string): Promise<QueuedCase | undefined>;
  settle(companyId: string, id: string, state: "done" | "escalated"): Promise<void>;
  rows(companyId: string): Promise<QueuedCase[]>;
}

export function memoryInternalQueue(): InternalQueueStore {
  const rows: QueuedCase[] = [];
  const find = (companyId: string, id: string) => rows.find((row) => row.companyId === companyId && row.id === id);
  return {
    async enqueue(row) {
      rows.push({ ...row });
    },
    async next(companyId, workerId) {
      return rows.find((row) => row.companyId === companyId && row.workerId === workerId && row.state === "queued");
    },
    async settle(companyId, id, state) {
      const row = find(companyId, id);
      if (!row) throw new Refused("not-found", "No such queued case for this company.");
      if (row.state === "queued") row.state = state; // settled once, never re-decided
    },
    async rows(companyId) {
      return rows.filter((row) => row.companyId === companyId).map((row) => ({ ...row }));
    },
  };
}

/** Queues a case under the caller's company; the case itself carries none. */
export async function enqueueCase(
  caller: Caller,
  worker: InternalWorker,
  input: unknown,
  queue: InternalQueueStore,
  now: () => Date,
): Promise<QueuedCase> {
  const row: QueuedCase = {
    id: `queued-${randomUUID()}`,
    companyId: caller.companyId,
    workerId: worker.id,
    case: parseCase(input),
    state: "queued",
    enqueuedAt: now().toISOString(),
  };
  await queue.enqueue(row);
  return row;
}

/**
 * Runs the next queued case for the caller's company and worker. A refusal leaves
 * the case queued: the queue never records work that did not happen.
 */
export async function dispatchNext(
  caller: Caller,
  worker: InternalWorker,
  queue: InternalQueueStore,
  deps: DispatchDeps,
): Promise<DispatchOutcome | null> {
  const row = await queue.next(caller.companyId, worker.id);
  if (!row) return null;
  const outcome = await dispatch(caller, worker, row.case, deps);
  await queue.settle(caller.companyId, row.id, outcome.kind);
  return outcome;
}
