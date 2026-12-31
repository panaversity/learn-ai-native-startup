// Why: the one object that says whether new work may start: the stop switch, a lock per company
// and month, and a budget per company. It is asked before work starts, never in the middle.
import { DurableObject } from "cloudflare:workers";

const LOCK_MS = 45 * 86_400_000; // longer than any close, so a lock left behind doesn't last for ever
const AGAIN_MS = 86_400_000; // what still rings after a day is told again
const QUIET_MS = 3_600_000;
const MESSAGES_A_MONTH = 1_000;
const MESSAGES_FOR_ALL = 10_000; // anyone can sign up and open shops, so all of them together have an end too
/** What the models may cost in a month, at list price, in the dollars their makers charge. The founder set these on 2026-12-31 for a pilot of five shops. The second is for every shop together. */
export const DOLLARS = { shop: 5, all: 25 };

export class Coordinator extends DurableObject<Env> {
  private get kv() { return this.ctx.storage.kv; }

  /** Halts new work, for one company or for "all". What is running finishes its step. */
  async stop(whom: string): Promise<void> { this.kv.put(`stop:${whom}`, true); }
  async resume(whom: string): Promise<void> { this.kv.delete(`stop:${whom}`); }
  async paused(companyId: string): Promise<boolean> {
    return Boolean(this.kv.get("stop:all") || this.kv.get(`stop:${companyId}`));
  }

  /** Takes the lock on one company's month. The same holder may take it again. */
  async begin(companyId: string, period: string, holder: string): Promise<"ok" | "stopped" | "locked"> {
    if (await this.paused(companyId)) return "stopped";
    const key = `lock:${companyId}:${period}`;
    const lock = this.kv.get<{ holder: string; until: number }>(key);
    if (lock && lock.holder !== holder && lock.until > Date.now()) return "locked";
    this.kv.put(key, { holder, until: Date.now() + LOCK_MS });
    return "ok";
  }
  async release(companyId: string, period: string, holder: string): Promise<void> {
    const key = `lock:${companyId}:${period}`;
    if (this.kv.get<{ holder: string }>(key)?.holder === holder) this.kv.delete(key);
  }

  /** What is kept about one shop: its stop switch, locks and counts. */
  private about(companyId: string): string[] {
    return [...this.kv.list()].map(([key]) => key).filter((key) => key.split(":")[1] === companyId);
  }
  async remembers(companyId: string): Promise<number> { return this.about(companyId).length; }
  async forget(companyId: string): Promise<void> { for (const key of this.about(companyId)) this.kv.delete(key); }

  /** Which of these alarms to tell somebody about now, and in how many shops each rings. The ones in `asked` that weren't found are over. */
  async ring(companyId: string, found: string[], asked: string[]): Promise<{ alarm: string; shops: number }[]> {
    for (const a of asked) if (!found.includes(a)) this.kv.delete(`alarm:${companyId}:${a}`);
    const now = [];
    for (const alarm of found) {
      const key = `alarm:${companyId}:${alarm}`;
      if (this.kv.get<number>(key) && this.kv.get<number>(key)! > Date.now() - AGAIN_MS) continue; // told already
      const told = this.kv.get<number>(`alarm-told:${alarm}`) ?? 0;
      this.kv.put(key, 0);
      if (told > Date.now() - QUIET_MS) continue; // it rings somewhere else too. The next look tells about them together
      const all = [...this.kv.list({ prefix: "alarm:" })].map(([k]) => k).filter((k) => k.endsWith(`:${alarm}`));
      for (const k of all) this.kv.put(k, Date.now());
      this.kv.put(`alarm-told:${alarm}`, Date.now());
      now.push({ alarm, shops: all.length });
    }
    return now;
  }
  /** Nobody could be told, so it counts as not told. */
  async unring(alarm: string): Promise<void> {
    this.kv.delete(`alarm-told:${alarm}`);
    for (const [k] of [...this.kv.list({ prefix: "alarm:" })]) if (k.endsWith(`:${alarm}`)) this.kv.delete(k);
  }
  /** The schedule ran. `/health` says so, and an outside watcher notices when it stops. */
  async beat(): Promise<void> { this.kv.put("beat", Date.now()); }
  async lastBeat(): Promise<number> { return this.kv.get<number>("beat") ?? 0; }

  /** Takes what a model call cost off this month's budget. The call is done, so this never refuses: the next message is. */
  async charge(companyId: string, usd: number): Promise<void> {
    const month = new Date().toISOString().slice(0, 7);
    for (const key of [`usd:${companyId}:${month}`, `usd-of-all:${month}`]) this.kv.put(key, (this.kv.get<number>(key) ?? 0) + usd);
  }
  private spentUp(companyId: string, month: string): boolean {
    return (this.kv.get<number>(`usd:${companyId}:${month}`) ?? 0) >= DOLLARS.shop || (this.kv.get<number>(`usd-of-all:${month}`) ?? 0) >= DOLLARS.all;
  }

  /** Counts messages against this month's budget. Over the budget, nothing is counted. */
  async spend(companyId: string, messages: number): Promise<"ok" | "over_budget"> {
    const month = new Date().toISOString().slice(0, 7);
    const [mine, everyones] = [`spent:${companyId}:${month}`, `spent-by-all:${month}`];
    const [spent, together] = [(this.kv.get<number>(mine) ?? 0) + messages, (this.kv.get<number>(everyones) ?? 0) + messages];
    if (spent > MESSAGES_A_MONTH || together > MESSAGES_FOR_ALL || this.spentUp(companyId, month)) return "over_budget";
    this.kv.put(mine, spent);
    this.kv.put(everyones, together);
    return "ok";
  }
}

export const coordinator = (env: Env) => env.COORDINATOR.getByName("closebook");
