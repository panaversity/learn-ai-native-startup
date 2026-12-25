// Why: the owner's page about money. Paying happens on the payment company's page, reached from here and never from a chat.
import { z } from "zod";
import { database } from "../db.ts";
import { openDoor } from "../doors.ts";
import { type Caller, Period } from "../dsor/port.ts";
import { escape, fromElsewhere, goTo, page, signInFirst } from "../html.ts";
import { logFailure } from "../log.ts";
import { may } from "../roles.ts";
import { visitorOf } from "../tenant.ts";
import { refused, type ToolResult } from "../tools/tool.ts";
import { customerOf, ensureCustomer } from "./billing.ts";
import { BANDS, CURRENCY, standingOf, UNPAID } from "./plans.ts";
import { managePage, payPage, stripeFor } from "./stripe.ts";

/** What an AI app may show: OpenAI's directory allows a page that explains plans, and no link to one where a person buys. */
export const plansAddress = (env: Env) => `${env.BASE_URL}/plans`;

/** Written down like any refusal, with the page that explains the plans. */
export async function refuseUnpaid(env: Env, caller: Caller, action: string): Promise<ToolResult> {
  const out = await openDoor(env).refuse(caller, action, ...UNPAID);
  return refused(...UNPAID, out.status === "DENIED" ? ` ${plansAddress(env)}` : "");
}

const home = '<p><a href="/">Home</a></p>';
const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? "";
const Form = z.discriminatedUnion("do", [z.strictObject({ do: z.literal("pay") }), z.strictObject({ do: z.literal("manage") }), z.strictObject({ do: z.literal("dispute"), period: Period, note: z.string().trim().min(1).max(1000) })]);

const prices = () => `<p>You pay for a month when your accountant has signed it. A month they send back costs nothing.</p>
<table><tr><th>Bank lines in the month<th>Price${BANDS.map((b, i) => `<tr><td>${b.upTo === Infinity ? `more than ${BANDS[i - 1]!.upTo}` : `up to ${b.upTo}`}<td>${b.amount} ${CURRENCY}`).join("")}</table>`;

/** For anybody, without a sign-in. Nothing here buys, and nothing here leads to a page that does. */
export const plansPage = () => page(200, "What CloseBook costs", `${prices()}
<h2>Without a plan</h2><p>Your books stay open to read, and a month that has begun goes on. No new month starts, and no new cost is recorded.</p>
<h2>Who can change it</h2><p>The shop's owner, signed in to CloseBook, under "Plan and payment". Nobody is ever asked for a card in a chat.</p>`);

export async function billingPage(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST") return new Response("Not allowed", { status: 405 });
  if (request.method === "POST" && fromElsewhere(request, env)) return page(403, "Nothing was changed", "<p>This came from another site.</p>");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst("/billing");
  if (visitor.kind !== "member") return page(403, "Plan and payment", `<p>Open a shop first.</p>${home}`);
  const { caller, role } = visitor.tenant;
  const { companyId, memberId } = caller;
  if (!may(role, "manage_billing")) {
    await openDoor(env).refuse(caller, "manage_billing", "NOT_PERMITTED", "You aren't allowed to do this");
    return page(403, "Plan and payment", `<p>Only an owner can see this.</p>${home}`);
  }
  const db = database(env.DATABASE_URL);
  const stripe = stripeFor(env);

  if (request.method === "POST") {
    const form = Form.safeParse(Object.fromEntries(await request.formData()));
    if (!form.success) return page(400, "Nothing was changed", `<p>Please write in a few words what was wrong.</p>${home}`);
    if (form.data.do === "dispute") {
      const { period, note } = form.data;
      const done = await db.tx(companyId, (q) => q("UPDATE charges SET disputed_at = now(), disputed_by = $1, dispute_note = $2 WHERE period = $3 AND disputed_at IS NULL RETURNING 1", [memberId, note, period]));
      return done.length ? goTo("/billing") : page(409, "Nothing was changed", `<p>There is no charge for that month, or you have already told us.</p>${home}`);
    }
    if (!stripe) return page(503, "Plan and payment", `<p>Paying isn't set up yet. Please write to us.</p>${home}`);
    try {
      const { status } = await db.tx(companyId, (q) => standingOf(q, Date.now()));
      const paying = status === "active" || status === "past_due";
      if (form.data.do === "pay" && paying) return goTo("/billing"); // a second plan would charge each month twice
      const url = form.data.do === "pay" ? await payPage(stripe, env, await ensureCustomer(env, companyId)) : await managePage(stripe, env, (await customerOf(env, companyId))!);
      return page(200, "Go to the payment page", `<p>The next page belongs to Stripe, the company that takes our payments. We never see your card.</p><p><a href="${escape(url)}" rel="noreferrer">Go on to Stripe</a></p><p><a href="/billing">Back</a></p>`);
    } catch (error) {
      logFailure("the payment page couldn't be opened", error);
      return page(502, "Plan and payment", `<p>The payment page can't be reached. Nothing was charged. Please try again in a few minutes.</p>${home}`);
    }
  }

  const { standing, months } = await db.tx(companyId, async (q) => ({
    standing: await standingOf(q, Date.now()),
    months: await q<{ period: string; band: string; bank_lines: number; amount: string; currency: string; disputed_at: Date | null; dispute_outcome: string | null; dispute_answer: string | null }>("SELECT period, band, bank_lines, amount::text, currency, disputed_at, dispute_outcome, dispute_answer FROM charges ORDER BY period DESC LIMIT 36"),
  }));
  const paying = standing.status === "active" || standing.status === "past_due";
  const words = {
    trial: standing.mayStart ? `You are trying CloseBook for free until ${day(standing.until)}.` : "Your free time is over. Your books stay open to read, and no new work starts.",
    active: "Your plan is active.",
    past_due: standing.mayStart ? `Your last payment didn't work. New work goes on until ${day(standing.until)}. Please look at your card.` : "Your last payment didn't work, so no new work starts. Your books stay open to read.",
    ended: "You have no plan. Your books stay open to read, and no new work starts.",
  }[standing.status];
  const button = (what: string, label: string) => `<form method="post"><input type="hidden" name="do" value="${what}"><button>${label}</button></form>`;
  const state = (m: (typeof months)[number]) => (m.dispute_outcome === "upheld" ? "you don't pay for it" : m.dispute_outcome === "refused" ? "we looked, and the charge stays" : m.disputed_at ? "we are looking at it" : "");
  return page(200, "Plan and payment", `<p>For <strong>${escape(visitor.tenant.company)}</strong>. ${words}</p>
<h2>What a month costs</h2>${prices()}
${paying ? button("manage", "Card, invoices, or end the plan") : button("pay", "Choose this plan")}
<h2>Your months</h2>${months.length ? `<table><tr><th>Month<th>Lines<th>Price<th>${months.map((m) => `<tr><td>${m.period}<td>${m.bank_lines}<td>${m.amount} ${m.currency}<td>${state(m)}${m.dispute_answer ? `: ${escape(m.dispute_answer)}` : ""}`).join("")}</table>
<h3>Was a month wrong?</h3><form method="post"><input type="hidden" name="do" value="dispute"><label>Month <select name="period">${months.filter((m) => !m.disputed_at).map((m) => `<option>${m.period}</option>`).join("")}</select></label><label>What was wrong? <textarea name="note" maxlength="1000" required></textarea></label><button>Tell us</button></form><p>A person looks at it, and answers you. Until then we don't charge a month that isn't charged yet.</p>` : "<p>None yet.</p>"}${home}`);
}
