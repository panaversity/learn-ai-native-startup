// Why: a small API for the monthly close, for the signed-in person's own company. Its inputs are strict,
// so a request that names a company is refused.
import { z } from "zod";
import { approvalUrl } from "./channels/send.ts";
import { UNPAID } from "./billing/plans.ts";
import { linkNumber, unlinkMember } from "./channels/link.ts";
import { readCase } from "./closing/case-file.ts";
import { answerQuestion, startClose } from "./closing/start.ts";
import { conversationFor, conversationName } from "./conversations.ts";
import { database, type Db } from "./db.ts";
import { openDoor } from "./doors.ts";
import { Period } from "./dsor/port.ts";
import { fromElsewhere } from "./html.ts";
import { may } from "./roles.ts";
import { type Tenant, unpaid, visitorOf } from "./tenant.ts";

type Context = { env: Env; db: Db; tenant: Tenant; id: string };
type Route = { method: string; path: RegExp; action: string | null; query?: z.ZodType; body?: z.ZodType; run(c: Context, input: never): Promise<Response> };
const route = <Q extends z.ZodType, B extends z.ZodType>(r: Omit<Route, "run" | "query" | "body"> & { query?: Q; body?: B; run(c: Context, input: z.infer<Q> & z.infer<B>): Promise<Response> }): Route => r as unknown as Route;
const fail = (status: number, error: string) => Response.json({ error }, { status });
const MessageId = z.string().regex(/^[\w.-]{1,100}$/);

const ROUTES: Route[] = [
  route({ method: "GET", path: /^\/me$/, action: null, run: async ({ tenant }) => Response.json({ memberId: tenant.caller.memberId, company: tenant.company, currency: tenant.currency, role: tenant.role }) }),

  route({ method: "GET", path: /^\/transactions$/, action: "list_transactions", query: z.strictObject({ period: Period }),
    async run({ env, tenant }, { period }) {
      const out = await openDoor(env).read(tenant.caller, "list_transactions", (books) => books.listTransactions(tenant.caller, period));
      return out.status === "OK" ? Response.json({ transactions: out.value }) : fail(403, out.reason);
    } }),

  route({ method: "POST", path: /^\/closes$/, action: "start_close", body: z.strictObject({ period: Period }),
    async run({ env, tenant }, { period }) {
      const { started, status } = await startClose(env, tenant.caller, period);
      return Response.json({ period, started, status });
    } }),
  route({ method: "GET", path: /^\/closes\/(\d{4}-\d{2})$/, action: "read_case",
    async run({ db, tenant, id }) {
      const file = await db.tx(tenant.caller.companyId, (q) => readCase(q, id));
      return file ? Response.json(file) : fail(404, "Nobody has started this month");
    } }),

  route({ method: "GET", path: /^\/questions$/, action: "list_questions",
    run: async ({ db, tenant }) => Response.json({ questions: await db.tx(tenant.caller.companyId, (q) => q(`SELECT question_id AS id, subject, question FROM questions WHERE status = 'waiting' ORDER BY subject`)) }) }),
  route({ method: "POST", path: /^\/questions\/([\w.-]{1,200})\/answer$/, action: "answer_question", body: z.strictObject({ text: z.string().trim().min(1).max(2000) }),
    async run({ env, tenant, id }, { text }) {
      const out = await answerQuestion(env, tenant.caller, id, text);
      return out.taken ? Response.json({ taken: true }) : fail(404, out.reason);
    } }),

  route({ method: "GET", path: /^\/approvals$/, action: "list_approvals",
    async run({ env, db, tenant: { caller } }) {
      const waiting = await db.tx(caller.companyId, (q) => q<{ proposal_id: string; period: string; reason: string; expires_at: Date }>("SELECT proposal_id, period, reason, expires_at FROM proposals WHERE status = 'PENDING' AND reviewer_id = $1 AND expires_at > now() ORDER BY expires_at", [caller.memberId]));
      return Response.json({ approvals: await Promise.all(waiting.map(async (p) => ({ period: p.period, reason: p.reason, expiresAt: p.expires_at, url: await approvalUrl(env, caller.companyId, caller.memberId, p.proposal_id, p.expires_at) }))) });
    } }),

  route({ method: "POST", path: /^\/messages$/, action: "send_message",
    body: z.strictObject({ id: MessageId, text: z.string().trim().min(1).max(4000), receipt: z.strictObject({ mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]), base64: z.base64().max(1_900_000) }).optional() }),
    async run({ env, db, tenant: { caller: { companyId, memberId } } }, { id, text, receipt }) {
      const conversation = await db.tx(companyId, (q) => conversationFor(q, "app-", memberId, id));
      const out = await env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, conversation)).receive(memberId, { id, text, ...(receipt && { receipt: { mimeType: receipt.mimeType, bytes: new Uint8Array(Buffer.from(receipt.base64, "base64")) } }) });
      return out.taken ? Response.json({ id, status: "working" }, { status: 202 }) : fail(429, out.reason);
    } }),
  route({ method: "GET", path: /^\/messages\/([\w.-]{1,100})$/, action: "send_message",
    async run({ env, db, tenant: { caller: { companyId, memberId } }, id }) {
      const [mine] = await db.tx(companyId, (q) => q<{ conversation_id: string }>("SELECT conversation_id FROM assignments WHERE member_id = $1 AND starts_with(conversation_id, 'app-') AND assignment_id = conversation_id || ':' || $2", [memberId, id]));
      if (!mine) return fail(404, "There is no such message");
      const outcome = await env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, mine.conversation_id)).resultWithin(id, 5_000);
      return Response.json({ id, ...(outcome ?? { status: "working" }) });
    } }),

  route({ method: "PUT", path: /^\/settings$/, action: "change_settings", body: z.strictObject({ closeDay: z.int().min(1).max(28) }),
    async run({ db, tenant: { caller: { companyId, memberId } } }, { closeDay }) {
      await db.tx(companyId, (q) => q("INSERT INTO close_schedule VALUES ($1, $2, $3) ON CONFLICT (company_id) DO UPDATE SET member_id = EXCLUDED.member_id, close_day = EXCLUDED.close_day", [companyId, memberId, closeDay]));
      return Response.json({ closeDay });
    } }),

  route({ method: "POST", path: /^\/whatsapp$/, action: "link_number", body: z.strictObject({ number: z.string().transform((n) => n.replace(/[\s()+-]/g, "")).pipe(z.string().regex(/^\d{6,15}$/)), code: z.string().trim().regex(/^\d{8}$/) }),
    run: async ({ env, tenant }, { number, code }) => ((await linkNumber(env, tenant.caller, number, code)) ? Response.json({ linked: true }) : fail(400, "That code isn't right for this number, or it is too old")) }),
  route({ method: "DELETE", path: /^\/whatsapp$/, action: "link_number", run: async ({ env, tenant }) => (await unlinkMember(env, tenant.caller), Response.json({ linked: false })) }),
];

export async function api(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.slice("/api/v1".length);
  if (request.method !== "GET" && fromElsewhere(request, env)) return fail(403, "This came from another site");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return fail(401, "Sign in first");
  if (visitor.kind === "no_company") return fail(403, "You aren't a member of a company here");
  const { tenant } = visitor;
  if (!(await env.CALLS.limit({ key: `${tenant.caller.companyId}:${tenant.caller.memberId}` })).success) return fail(429, "Too many calls. Wait a minute");

  const found = ROUTES.find((r) => r.method === request.method && r.path.test(path));
  if (!found) return fail(404, "Not found");
  if (found.action && !may(tenant.role, found.action)) {
    await openDoor(env).refuse(tenant.caller, found.action, "NOT_PERMITTED", "You aren't allowed to do this");
    return fail(403, "You aren't allowed to do this");
  }
  if (found.action && request.method !== "GET" && (await unpaid(env, tenant.caller.companyId, found.action))) {
    await openDoor(env).refuse(tenant.caller, found.action, ...UNPAID);
    return Response.json({ error: `${UNPAID[1]}. An owner can choose a plan`, url: `${env.BASE_URL}/billing` }, { status: 402 });
  }
  const query = (found.query ?? z.strictObject({})).safeParse(Object.fromEntries(url.searchParams));
  if (!query.success) return fail(400, z.prettifyError(query.error));
  let json: unknown = {};
  if (found.body) {
    try { json = await request.json(); } catch { return fail(400, "Send JSON"); }
  }
  const body = (found.body ?? z.unknown()).safeParse(json);
  if (!body.success) return fail(400, z.prettifyError(body.error));
  return found.run({ env, tenant, db: database(env.DATABASE_URL), id: found.path.exec(path)?.[1] ?? "" }, { ...(query.data as object), ...(body.data as object) } as never);
}
