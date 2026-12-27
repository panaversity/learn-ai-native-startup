import { handleRequest, type CounterNamespace } from "./app.js";
import { Counter } from "./counter.js";
import { createTenantDb } from "./neon.js";

// Minimal shapes for what the runtime provides, so this file typechecks without
// Cloudflare's type package. cloudflare.config.ts declares the export and the binding.
interface DurableObjectId {
  toString(): string;
}

interface DurableObjectStub {
  increment(): Promise<number>;
}

interface DurableObjectNamespace {
  idFromName(name: string): DurableObjectId;
  get(id: DurableObjectId): DurableObjectStub;
}

interface Env {
  APP_DATABASE_URL: string;
}

// The Worker's own Durable Object export is reached through ctx.exports (the
// loopback binding to its own exports), not through an env binding.
interface ExecutionContext {
  exports: { Counter: DurableObjectNamespace };
}

export { Counter };

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const counters: CounterNamespace = {
      getByName(name) {
        const stub = ctx.exports.Counter.get(ctx.exports.Counter.idFromName(name));
        return { increment: () => stub.increment() };
      },
    };
    return handleRequest(request, { counters, db: createTenantDb(env.APP_DATABASE_URL) });
  },
};
