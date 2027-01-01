// Why: the list of our workers. What each one may do is written here once, checked in code at the door, and never left
// to a model. A new version is a new entry, so we can always say which one did a job.
import type { Query } from "../db.ts";
import type { Caller } from "../dsor/port.ts";
import type { Activity } from "./models.ts";

export type Work = "message" | "close" | "report" | "renewal"; // the kinds of assignment there are
export type WorkerDef = {
  name: string;
  version: number;
  /** Only a live version gets work. */
  life: "live" | "retired";
  job: string;
  takes: Work;
  /** The model activity it uses, or null: this worker is code alone. */
  activity: Activity | null;
  /** All it may do, whoever it works for. The person's role is checked as well, and can only take away. */
  may: readonly string[];
  /** It works in our own company, and no shop is shown it: src/company/desk.ts. */
  ours?: true;
};

export const WORKERS: readonly WorkerDef[] = [
  {
    name: "bookkeeper", version: 1, life: "live", takes: "message", activity: "converse",
    job: "Talks with one member of the shop: records an expense, answers questions about money, and starts a close",
    may: ["get_close_status", "ask_books", "list_open_questions", "list_exceptions", "find_double_payments", "list_transactions", "search_documents", "record_expense", "start_close",
      "match_lines", "suggest_category", "ask_owner", "read_case", "note_on_case", "request_approval", "close_month", "post_entries", "execute"],
  },
  {
    name: "closer", version: 1, life: "live", takes: "close", activity: null,
    job: "Closes one month: matches, asks the owner, sends it to the accountant, and posts what they signed",
    may: ["list_transactions", "match_lines", "close_month", "execute"],
  },
  {
    name: "triager", version: 1, life: "live", takes: "report", activity: "triage", ours: true,
    job: "Sorts a customer's report by how urgent it is, and calls a person of ours",
    may: ["sort_report", "file_ticket"],
  },
  {
    name: "renewer", version: 1, life: "live", takes: "renewal", activity: null, ours: true,
    job: "Sees that a shop's time runs out, and calls a person of ours before it does",
    may: ["file_ticket"],
  },
];

export type Assigned = { def: WorkerDef; by: { worker: string; workerVersion: number } };
const assigned = (def: WorkerDef): Assigned => ({ def, by: { worker: def.name, workerVersion: def.version } });
const newest = (list: readonly WorkerDef[], fits: (d: WorkerDef) => boolean) => list.filter((d) => d.life === "live" && fits(d)).sort((a, b) => b.version - a.version)[0];

/** Who does this work for this shop, or null if the shop has paused or let go of that worker. Code decides it, never a model. */
export async function assign(q: Query, companyId: string, work: Work, list = WORKERS): Promise<Assigned | null> {
  const def = newest(list, (d) => d.takes === work);
  if (!def) throw new Error(`No worker takes ${work}`);
  await q("INSERT INTO workers (company_id, worker, version) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [companyId, def.name, def.version]);
  const [row] = await q<{ version: number; status: string }>("SELECT version, status FROM workers WHERE worker = $1", [def.name]);
  if (row!.status !== "active") return null;
  const theirs = list.find((d) => d.name === def.name && d.version === row!.version && d.life === "live");
  if (theirs) return assigned(theirs); // a shop stays on its version while that one lives
  await q("UPDATE workers SET version = $1, changed_by = NULL, changed_at = now() WHERE worker = $2", [def.version, def.name]);
  return assigned(def);
}

/** The definition that was given a piece of work, for as long as that work lasts. */
export function definition(name: string, version?: number, list = WORKERS): WorkerDef {
  const def = list.find((d) => d.name === name && d.version === version) ?? newest(list, (d) => d.name === name);
  if (!def) throw new Error(`There is no worker ${name}`);
  return def;
}

/** The person it works for, held to what this worker may do. */
export const actingAs = (def: WorkerDef, caller: Pick<Caller, "companyId" | "memberId">): Caller =>
  ({ companyId: caller.companyId, memberId: caller.memberId, via: "agent", within: { name: `worker:${def.name}@${def.version}`, may: def.may } });

export type Status = "active" | "suspended" | "retired";
/** An owner pauses, resumes or lets go of a worker. Letting go is for good. */
export async function setStatus(q: Query, companyId: string, memberId: string, name: string, status: Status, list = WORKERS): Promise<boolean> {
  const def = newest(list, (d) => d.name === name);
  if (!def) return false;
  await q("INSERT INTO workers (company_id, worker, version) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [companyId, def.name, def.version]);
  return (await q("UPDATE workers SET status = $1, changed_by = $2, changed_at = now() WHERE worker = $3 AND status <> 'retired' RETURNING 1", [status, memberId, name])).length > 0;
}
export const listWorkers = async (q: Query, list = WORKERS.filter((d) => !d.ours)) => {
  const rows = await q<{ worker: string; version: number; status: Status }>("SELECT worker, version, status FROM workers");
  return [...new Set(list.map((d) => d.name))].map((name) => {
    const row = rows.find((r) => r.worker === name);
    const def = definition(name, row?.version, list);
    return { name, version: def.version, status: row?.status ?? "active", job: def.job };
  });
};
