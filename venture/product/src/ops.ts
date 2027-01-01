// Why: the founder's emergency switch. One signed call stops new work for one shop or for everyone.
// `npm run stop` makes it. The other signed call does the Worker's part of a deletion. Neither can read a record.
import { z } from "zod";
import { coordinator } from "./coordinator.ts";
import { eraseStores, Order as Erase } from "./deletion/stores.ts";
import { EVERYONE, noteAccess, US } from "./access-log.ts";
import { database } from "./db.ts";
import { logFailure } from "./log.ts";
import { hex, hmac, sameText } from "./crypto.ts";

const FRESH_MS = 5 * 60_000;
const Order = z.strictObject({ whom: z.string().regex(/^[a-z0-9-]{1,40}$/), stop: z.boolean() });

/** Signs one order at one moment. The script and the check both use it. */
export async function signOps(secret: string, body: string, at: number): Promise<string> {
  if (secret.length < 32) throw new Error("OPS_SECRET must be at least 32 characters");
  return `t=${at},v1=${hex(await hmac(secret, `ops:${at}.${body}`))}`;
}

/** What was signed, or the answer to give instead. */
async function signed(request: Request, env: Env): Promise<unknown | Response> {
  if (!env.OPS_SECRET || request.method !== "POST") return new Response("Not found", { status: 404 });
  const [body, header] = [await request.text(), request.headers.get("x-closebook-signature") ?? ""];
  const at = Number(/^t=(\d{1,16}),v1=[0-9a-f]+$/.exec(header)?.[1]);
  if (!at || Math.abs(Date.now() - at) > FRESH_MS || !sameText(await signOps(env.OPS_SECRET, body, at), header)) return new Response("Bad signature", { status: 401 });
  try { return JSON.parse(body); } catch { return new Response("Not JSON", { status: 400 }); }
}

export async function opsErase(request: Request, env: Env): Promise<Response> {
  const body = await signed(request, env);
  if (body instanceof Response) return body;
  const order = Erase.safeParse(body);
  if (!order.success) return new Response("That is no deletion", { status: 400 });
  const left = await eraseStores(env, order.data);
  console.log(JSON.stringify({ event: "ops.erase", companyId: order.data.companyId, erasureId: order.data.erasureId, step: order.data.step, planned: left !== null }));
  return left ? Response.json(left) : new Response("No such plan", { status: 404 });
}

export async function opsSwitch(request: Request, env: Env): Promise<Response> {
  const body = await signed(request, env);
  if (body instanceof Response) return body;
  const order = Order.safeParse(body);
  if (!order.success) return new Response("Say whom, and whether to stop", { status: 400 });
  const { whom, stop } = order.data;
  await (stop ? coordinator(env).stop(whom) : coordinator(env).resume(whom));
  console.log(JSON.stringify({ event: "ops.switch", whom, stop }));
  // After it, and never in its way: the switch must work when the database doesn't.
  const noted = await database(env.DATABASE_URL).tx(whom, (q) => noteAccess(q, whom === "all" ? EVERYONE : whom, US, stop ? "work_stopped" : "work_resumed")).then(() => true, (error) => (logFailure("the stop switch couldn't be noted", error), false));
  return Response.json({ whom, stopped: stop, noted });
}
