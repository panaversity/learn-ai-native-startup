import { DurableObject } from "cloudflare:workers";

/**
 * One Durable Object per name. The runtime calls `new Counter(state, env)` and
 * `state.storage` is backed by SQLite (declared in cloudflare.config.ts).
 * Extends DurableObject so the runtime allows RPC calls such as increment().
 */
export class Counter extends DurableObject {
  async increment(): Promise<number> {
    // One object handles its requests one at a time, so read-then-write is safe
    // inside a single object.
    const current = (await this.ctx.storage.get<number>("count")) ?? 0;
    const next = current + 1;
    await this.ctx.storage.put("count", next);
    return next;
  }
}
