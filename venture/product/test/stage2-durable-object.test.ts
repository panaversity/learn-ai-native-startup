// Stage 2 Durable Object: the duplicate check and the state update are one atomic step.
// The fake runtime yields on every storage call (like a real one can), so without
// blockConcurrencyWhile two concurrent copies of one message id would both pass the check.

import { describe, expect, it } from "vitest";
import { ConversationDO, CoordinatorDO } from "../deploy/stage2-worker.js";

type Stored = Map<string, unknown>;

function fakeContext() {
  const data: Stored = new Map();
  let tail: Promise<unknown> = Promise.resolve();
  const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
  return {
    storage: {
      async get<T>(key: string): Promise<T | undefined> {
        await tick();
        return data.get(key) as T | undefined;
      },
      async put<T>(key: string, value: T): Promise<void> {
        await tick();
        data.set(key, value);
      },
    },
    // The real API runs the callback with no other request able to interleave.
    blockConcurrencyWhile<T>(fn: () => Promise<T>): Promise<T> {
      const run = tail.then(fn, fn);
      tail = run.catch(() => undefined);
      return run;
    },
    data,
  };
}

const env = {} as never;
const message = (id: string) => new Request(`https://object/message`, { method: "POST", body: JSON.stringify({ id, text: "hello" }) });

describe("the stage 2 conversation object", () => {
  it("processes two concurrent copies of one message id once", async () => {
    const ctx = fakeContext();
    const object = new ConversationDO(ctx as never, env);
    const [first, second] = await Promise.all([object.fetch(message("m1")), object.fetch(message("m1"))]);
    const bodies = [await first.json(), await second.json()] as Array<{ duplicate?: boolean }>;
    expect(bodies.filter((b) => b.duplicate)).toHaveLength(1);
    const state = ctx.data.get("state") as { turns: unknown[]; seen: string[] };
    expect(state.turns).toHaveLength(1);
    expect(state.seen).toEqual(["m1"]);
  });

  it("still handles two different messages, one after the other", async () => {
    const ctx = fakeContext();
    const object = new ConversationDO(ctx as never, env);
    await Promise.all([object.fetch(message("m1")), object.fetch(message("m2"))]);
    const state = ctx.data.get("state") as { turns: unknown[]; seen: string[] };
    expect(state.turns).toHaveLength(2);
    expect(state.seen).toEqual(["m1", "m2"]);
  });

  it("two concurrent charges cannot both spend the same last unit", async () => {
    const ctx = fakeContext();
    await ctx.storage.put("budget", 1);
    const coordinator = new CoordinatorDO(ctx as never, env);
    const charge = () => coordinator.fetch(new Request("https://object/charge", { method: "POST" }));
    const [first, second] = await Promise.all([charge(), charge()]);
    expect([first.status, second.status].sort()).toEqual([200, 429]);
    expect(ctx.data.get("budget")).toBe(0);
  });
});
