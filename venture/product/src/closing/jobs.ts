// Why: one run of a close, as a person's AI app sees it. A task and a tool both tell this story, so they can't differ.
import type { Db } from "../db.ts";
import type { Door } from "../dsor/door.ts";
import type { Caller } from "../dsor/port.ts";
import { ENDED, PROCESS, type Status } from "./case-file.ts";

/** `correlationId` is for our logs, and no app is shown it. */
export type JobView = { correlationId: string; jobId: string; period: string; status: Status; ended: boolean; message: string; why: string; startedAt: string; changedAt: string };

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** Our own words. They hold nothing from a record. */
const SAYS: Record<Status, (period: string, waiting: number) => string> = {
  starting: (p) => `The close of ${p} is starting.`,
  matching: (p) => `The worker is matching the bank lines of ${p}.`,
  waiting_owner: (_, n) => `Waiting for the owner: ${count(n, "question")}.`,
  waiting_review: (p) => `Waiting for the accountant to check and sign ${p}.`,
  posting: (p) => `${p} is signed, and is being booked.`,
  closed: (p) => `${p} is closed and signed.`,
  sent_back: (p) => `The accountant sent ${p} back. An owner can start it again.`,
  expired: (p) => `Nobody signed ${p} in time. An owner can start it again.`,
  stopped: (p) => `The close of ${p} stopped, and nothing was booked. An owner can start it again.`,
  needs_person: (p) => `The close of ${p} stopped, because it needs a person.`,
  failed: (p) => `The close of ${p} failed. An owner can start it again.`,
};

/** The job, or null for one that isn't this shop's. The role is checked on every look. */
export function readJob(door: Door, db: Db, caller: Caller, jobId: string) {
  return door.read(caller, "get_job_status", () => db.tx(caller.companyId, async (q): Promise<JobView | null> => {
    const [j] = await q<{ matter_id: string; status: Status; why: string; started_at: Date; changed_at: Date; correlation_id: string }>("SELECT correlation_id, matter_id, status, why, started_at, changed_at FROM jobs WHERE job_id = $1", [jobId]);
    if (!j) return null;
    const waiting = await q("SELECT 1 FROM questions WHERE conversation_id = $1 AND status = 'waiting'", [`${PROCESS}${jobId}`]);
    return { correlationId: j.correlation_id, jobId, period: j.matter_id, status: j.status, ended: j.status === "closed" || ENDED.includes(j.status), message: SAYS[j.status](j.matter_id, waiting.length), why: j.why, startedAt: j.started_at.toISOString(), changedAt: j.changed_at.toISOString() };
  }));
}
