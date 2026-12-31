// Why: what people tell us, kept as items we can count. Who said it isn't kept, only their role in the shop.
import { z } from "zod";
import { database } from "./db.ts";
import { escape, fromElsewhere, page, signInFirst } from "./html.ts";
import { logFailure } from "./log.ts";
import { FilterDown, mask } from "./privacy/privacy.ts";
import { may } from "./roles.ts";
import { visitorOf } from "./tenant.ts";

const KINDS = { bug: "Something is wrong", confusion: "I don't understand something", request: "Something is missing", praise: "Something is good" } as const;
const A_DAY = 30; // for one shop
const Item = z.object({ kind: z.enum(["bug", "confusion", "request", "praise"]), job: z.string().max(100), text: z.string().trim().min(1).max(1000) });

/** Takes out addresses, numbers and links. The filter then looks for names, and still misses some, so nobody copies this text into Git. */
export const withoutContacts = (text: string): string => text
  .replace(/https?:\/\/\S+|\bwww\.\S+/gi, "[link]")
  .replace(/[^\s@]+@[^\s@]+\.[^\s@.,;]+/g, "[email]")
  .replace(/\+\d[\d\s().-]{6,}\d|(?<![\d.-])\d{8,}(?![\d.-])/g, "[number]");

const home = '<p><a href="/">Home</a></p>';

export async function feedbackPage(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST") return new Response("Not allowed", { status: 405 });
  if (request.method === "POST" && fromElsewhere(request, env)) return page(403, "Nothing was sent", "<p>This came from another site.</p>");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst("/feedback");
  if (visitor.kind !== "member" || !may(visitor.tenant.role, "send_feedback")) return page(403, "Tell us", `<p>Open a shop first.</p>${home}`);
  const { caller, role } = visitor.tenant;
  const db = database(env.DATABASE_URL);
  // What they can choose from is what they may see: a viewer isn't told about closes that wait.
  const jobs = await db.tx(caller.companyId, async (q) => [
    ...(may(role, "get_job_status") ? await q<{ id: string; name: string }>("SELECT correlation_id AS id, 'The close of ' || matter_id AS name FROM jobs ORDER BY matter_id DESC, run DESC LIMIT 5") : []),
    ...await q<{ id: string; name: string }>("SELECT correlation_id AS id, 'My message of ' || to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC' AS name FROM assignments WHERE member_id = $1 ORDER BY created_at DESC LIMIT 5", [caller.memberId]),
  ]);
  const form = (problem = "") => `${problem && `<p><strong>${escape(problem)}</strong></p>`}<form method="post"><label>What is it? <select name="kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
<label>What is it about? <select name="job"><option value="">Nothing on this list</option>${jobs.map((j) => `<option value="${escape(j.id)}">${escape(j.name)}</option>`).join("")}</select></label>
<label>In your words. If you name somebody, we see it and the AI doesn't. Please leave out numbers and addresses <textarea name="text" rows="5" maxlength="1000" required></textarea></label><button>Send</button></form>${home}`;
  if (request.method === "GET") return page(200, "Tell us", form());

  const item = Item.safeParse({ job: "", ...Object.fromEntries(await request.formData()) });
  if (!item.success || (item.data.job && !jobs.some((j) => j.id === item.data.job))) return page(400, "Tell us", form("Choose from the lists, and write a few words."));
  const { kind, job, text } = item.data;
  let body: string;
  const said = withoutContacts(text);
  try { body = await mask(env, "feedback", caller.companyId, said); } catch (error) {
    if (!(error instanceof FilterDown)) throw error;
    logFailure("feedback wasn't taken: the privacy filter is down", error);
    return page(503, "Tell us", form("We can't take this now. Nothing was kept. Please try again in a few minutes."));
  }
  const taken = await db.tx(caller.companyId, async (q) => {
    const today = await q("SELECT 1 FROM feedback WHERE at > now() - interval '1 day'");
    if (today.length >= A_DAY) return null;
    const [kept] = await q<{ id: string }>("INSERT INTO feedback (company_id, kind, role, correlation_id, body, said) VALUES ($1, $2, $3, $4, $5, $6) RETURNING feedback_id AS id", [caller.companyId, kind, role, job || null, body.slice(0, 1000), said.slice(0, 1000)]);
    return kept!.id;
  });
  // Sorted within minutes. If the queue is down, the report is kept all the same, and is in the week's list.
  if (taken && env.OUR_COMPANY) await env.EVENTS.send({ kind: "report", companyId: caller.companyId, feedbackId: taken }).catch((e: unknown) => logFailure("a report wasn't handed to our desk", e));
  return taken ? page(200, "Thank you", `<p>${env.OUR_COMPANY ? "We look at it today if it sounds urgent, and at everything once a week." : "We read everything once a week. If something is urgent, write to the person who set you up."}</p>${home}`) : page(429, "Tell us", `<p>That is a lot for one day. Please write to us directly.</p>${home}`);
}
