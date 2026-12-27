// Stage 2: Conversation and Coordinator Durable Objects, SQLite-backed
// (new_sqlite_classes in wrangler.jsonc). No Neon, no model, no secrets:
// a fake model and the DO's own storage. Caps live in code, and there is
// no setInterval and no alarm rescheduling anywhere.

interface DurableObjectId {
  toString(): string;
}
interface DurableObjectStub {
  fetch(request: Request): Promise<Response>;
}
interface DurableObjectNamespace {
  idFromName(name: string): DurableObjectId;
  get(id: DurableObjectId): DurableObjectStub;
}
interface DurableObjectStorage {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, value: T): Promise<void>;
}
interface DurableObjectState {
  storage: DurableObjectStorage;
  // The Cloudflare runtime API that runs the callback while no other request
  // can interleave with this object (https://developers.cloudflare.com/durable-objects/api/).
  blockConcurrencyWhile<T>(fn: () => Promise<T>): Promise<T>;
}

interface Env {
  CONVERSATION: DurableObjectNamespace;
  COORDINATOR: DurableObjectNamespace;
}

const MAX_TURNS = 50; // a conversation stops accepting after this
const MAX_BUDGET = 500; // the coordinator's charge limit, in runs

type Turn = { messageId: string; text: string; reply: string };
type ConversationState = { turns: Turn[]; seen: string[] };

const empty = (): ConversationState => ({ turns: [], seen: [] });

export class ConversationDO {
  constructor(
    private readonly ctx: DurableObjectState,
    private readonly env: Env,
  ) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/history" && request.method === "GET") {
      return Response.json((await this.ctx.storage.get<ConversationState>("state")) ?? empty());
    }

    if (url.pathname === "/message" && request.method === "POST") {
      const body = (await request.json()) as { id?: string; text?: string };
      if (!body.id || !body.text) return Response.json({ error: "id and text are required" }, { status: 400 });

      // One message at a time: the duplicate check and the state update are atomic
      // together, so two concurrent copies of one id cannot both be processed.
      return this.ctx.blockConcurrencyWhile(async () => {
        const state = (await this.ctx.storage.get<ConversationState>("state")) ?? empty();
        // A repeated message id is processed once.
        if (state.seen.includes(body.id!)) return Response.json({ duplicate: true, id: body.id });
        if (state.turns.length >= MAX_TURNS) return Response.json({ error: "turn cap reached", cap: MAX_TURNS }, { status: 429 });

        // The fake model: deterministic and local, no external call.
        const reply = `fake reply to ${body.id}: ${body.text}`;
        state.turns.push({ messageId: body.id!, text: body.text!, reply });
        state.seen.push(body.id!);
        await this.ctx.storage.put("state", state);
        return Response.json({ id: body.id, reply, turns: state.turns.length });
      });
    }

    return new Response("not found", { status: 404 });
  }
}

export class CoordinatorDO {
  constructor(
    private readonly ctx: DurableObjectState,
    private readonly env: Env,
  ) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/status") {
      const budget = (await this.ctx.storage.get<number>("budget")) ?? MAX_BUDGET;
      const stopped = (await this.ctx.storage.get<boolean>("stopped")) ?? false;
      return Response.json({ budget, stopped, cap: MAX_BUDGET });
    }

    if (url.pathname === "/charge" && request.method === "POST") {
      // Same atomicity as /message: two charges cannot both read the same budget.
      return this.ctx.blockConcurrencyWhile(async () => {
        const budget = (await this.ctx.storage.get<number>("budget")) ?? MAX_BUDGET;
        if (budget <= 0) return Response.json({ error: "budget spent" }, { status: 429 });
        await this.ctx.storage.put("budget", budget - 1);
        return Response.json({ budget: budget - 1 });
      });
    }

    return new Response("not found", { status: 404 });
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/health") return Response.json({ status: "ok", stage: 2 });

    // One object per conversation, named from the company and the conversation.
    // The demo company is fixed until sign-in arrives.
    const conversation = /^\/conversation\/([a-z0-9-]{1,40})(\/message|\/history)$/.exec(url.pathname);
    if (conversation) {
      const stub = env.CONVERSATION.get(env.CONVERSATION.idFromName(`company:demo:conversation:${conversation[1]}`));
      const inner = new URL(request.url);
      inner.pathname = conversation[2]!;
      return stub.fetch(new Request(inner, request));
    }

    const coordinator = /^\/coordinator(\/status|\/charge)$/.exec(url.pathname);
    if (coordinator) {
      const stub = env.COORDINATOR.get(env.COORDINATOR.idFromName("company:demo:worker"));
      const inner = new URL(request.url);
      inner.pathname = coordinator[1]!;
      return stub.fetch(new Request(inner, request));
    }

    return new Response("not found", { status: 404 });
  },
};
