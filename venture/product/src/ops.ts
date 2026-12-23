// Why: the founder's emergency switch. One signed call stops new work for one shop or for everyone.
// `npm run stop` makes it. It can stop and start work, and can read nothing.
import { z } from "zod";
import { coordinator } from "./coordinator.ts";
import { hex, hmac, sameText } from "./crypto.ts";

const FRESH_MS = 5 * 60_000;
const Order = z.strictObject({ whom: z.string().regex(/^[a-z0-9-]{1,40}$/), stop: z.boolean() });

/** Signs one order at one moment. The script and the check both use it. */
export async function signOps(secret: string, body: string, at: number): Promise<string> {
  if (secret.length < 32) throw new Error("OPS_SECRET must be at least 32 characters");
  return `t=${at},v1=${hex(await hmac(secret, `ops:${at}.${body}`))}`;
}

export async function opsSwitch(request: Request, env: Env): Promise<Response> {
  if (!env.OPS_SECRET || request.method !== "POST") return new Response("Not found", { status: 404 });
  const [body, header] = [await request.text(), request.headers.get("x-closebook-signature") ?? ""];
  const at = Number(/^t=(\d{1,16}),v1=[0-9a-f]+$/.exec(header)?.[1]);
  if (!at || Math.abs(Date.now() - at) > FRESH_MS || !sameText(await signOps(env.OPS_SECRET, body, at), header)) return new Response("Bad signature", { status: 401 });
  const order = Order.safeParse(JSON.parse(body));
  if (!order.success) return new Response("Say whom, and whether to stop", { status: 400 });
  const { whom, stop } = order.data;
  await (stop ? coordinator(env).stop(whom) : coordinator(env).resume(whom));
  console.log(JSON.stringify({ event: "ops.switch", whom, stop }));
  return Response.json({ whom, stopped: stop });
}
