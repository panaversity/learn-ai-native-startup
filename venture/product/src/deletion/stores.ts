// Why: the part of a deletion that only the Worker can reach: conversations, drafts, processes, files and the
// coordinator. It deletes what a plan in the database says, and only the tables' owner can write a plan. So
// neither the ops key nor the Worker's own login is enough to delete a shop.
import { z } from "zod";
import { conversationName } from "../conversations.ts";
import { coordinator } from "../coordinator.ts";
import { database } from "../db.ts";
import { draftsObject } from "../screens/drafts.ts";

export const Order = z.strictObject({ companyId: z.string().regex(/^[a-z0-9-]{1,40}$/), erasureId: z.string().regex(/^[\w-]{1,60}$/), step: z.enum(["begin", "erase", "look", "end"]) });
export type Order = z.infer<typeof Order>;
export type Plan = { conversations: string[]; members: string[]; jobs: string[]; files: string[] };
/** What is still there, by store. All zero means it is gone. */
export type Left = { conversations: number; drafts: number; processes: number; files: number; coordinator: number };

async function planOf(env: Env, { companyId, erasureId }: Order): Promise<{ whole: boolean; plan: Plan } | null> {
  const [row] = await database(env.DATABASE_URL).tx(companyId, (q) => q<{ scope: string; plan: Plan }>("SELECT scope, plan FROM erasures WHERE erasure_id = $1 AND done_at IS NULL", [erasureId]));
  return row?.plan ? { whole: row.scope === "company", plan: row.plan } : null;
}
const prefixOf = (companyId: string) => `company/${companyId}/`;

async function keysUnder(bucket: R2Bucket, prefix: string): Promise<string[]> {
  const keys: string[] = [];
  for (let cursor: string | undefined; ; ) {
    const page = await bucket.list({ prefix, ...(cursor && { cursor }) });
    keys.push(...page.objects.map((o) => o.key));
    if (!page.truncated) return keys;
    cursor = page.cursor;
  }
}
const instance = async (env: Env, id: string) => { try { return await env.MONTHLY_CLOSE.get(id); } catch { return null; } };

async function look(env: Env, companyId: string, whole: boolean, plan: Plan): Promise<Left> {
  const count = async (list: Promise<boolean>[]) => (await Promise.all(list)).filter(Boolean).length;
  return {
    conversations: await count(plan.conversations.map((c) => env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, c)).holdsAnything())),
    drafts: await count(plan.members.map((m) => draftsObject(env, companyId, m).holdsAnything())),
    processes: await count(plan.jobs.map(async (id) => (await instance(env, id)) !== null)),
    files: whole ? (await keysUnder(env.RECEIPTS, prefixOf(companyId))).length : await count(plan.files.map(async (f) => (await env.RECEIPTS.head(prefixOf(companyId) + f)) !== null)),
    coordinator: whole ? await coordinator(env).remembers(companyId) : 0,
  };
}

/** Each step may run again. `begin` stops the shop's new work first, so that nothing is written behind us. */
export async function eraseStores(env: Env, order: Order): Promise<Left | null> {
  const found = await planOf(env, order);
  if (!found) return null;
  const { companyId } = order;
  const { whole, plan } = found;
  if (order.step === "begin" && whole) await coordinator(env).stop(companyId);
  if (order.step === "erase") await eraseParts(env, companyId, whole, plan);
  // Last of all, once the shop is gone from the database: nothing can come in for it any more.
  if (order.step === "end" && whole) await coordinator(env).forget(companyId);
  return look(env, companyId, whole, plan);
}

/** Who may call it checks first: a plan of the tables' owner above, or the database's own mark on a sandbox. */
export async function eraseParts(env: Env, companyId: string, whole: boolean, plan: Plan): Promise<void> {
  for (const id of plan.jobs) await (await instance(env, id))?.delete();
  for (const c of plan.conversations) await env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, c)).erase().catch(() => {}); // it ends itself, and with it this call. `look` says whether it worked
  for (const m of plan.members) await draftsObject(env, companyId, m).erase();
  const files = whole ? await keysUnder(env.RECEIPTS, prefixOf(companyId)) : plan.files.map((f) => prefixOf(companyId) + f);
  for (let i = 0; i < files.length; i += 1000) await env.RECEIPTS.delete(files.slice(i, i + 1000));
}
