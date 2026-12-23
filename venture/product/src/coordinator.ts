// Why: the one object that says whether new work may start: the stop switch, a lock per company
// and month, and a budget per company. It is asked before work starts, never in the middle.
import { DurableObject } from "cloudflare:workers";

const LOCK_MS = 45 * 86_400_000; // longer than any close, so a lock left behind doesn't last for ever
const MESSAGES_A_MONTH = 1_000; // counted in messages until step 29 measures dollars
const MESSAGES_FOR_ALL = 10_000; // anyone can sign up and open shops, so all of them together have an end too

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

  /** Counts messages against this month's budget. Over the budget, nothing is counted. */
  async spend(companyId: string, messages: number): Promise<"ok" | "over_budget"> {
    const month = new Date().toISOString().slice(0, 7);
    const [mine, everyones] = [`spent:${companyId}:${month}`, `spent-by-all:${month}`];
    const [spent, together] = [(this.kv.get<number>(mine) ?? 0) + messages, (this.kv.get<number>(everyones) ?? 0) + messages];
    if (spent > MESSAGES_A_MONTH || together > MESSAGES_FOR_ALL) return "over_budget";
    this.kv.put(mine, spent);
    this.kv.put(everyones, together);
    return "ok";
  }
}

export const coordinator = (env: Env) => env.COORDINATOR.getByName("closebook");
