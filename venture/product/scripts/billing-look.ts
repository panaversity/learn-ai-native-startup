// Why: "the month isn't on /billing" has several causes, and the page can't name them. This only reads, and says where each shop stands.
//   npm run billing:look        OWNER_URL is the tables' owner. With STRIPE_KEY, a test key, it also finds the customer at Stripe
import { database } from "../src/db.ts";
import { testStripe } from "./stripe-setup.ts";

if (!process.env.OWNER_URL) throw new Error("Set OWNER_URL (the tables' owner)");
const db = database(process.env.OWNER_URL);
const time = (d: Date | null) => (d ? `${d.toISOString().slice(0, 19).replace("T", " ")} UTC` : "never");
for (const { company_id } of await db.tx("", (q) => q<{ company_id: string }>("SELECT company_id FROM company_ids ORDER BY 1"))) {
  const [plan, closes, waiting, months] = await db.tx(company_id, async (q) => [
    (await q<{ status: string; pay_by: string; started_at: Date | null; stripe_customer: string | null }>("SELECT status, pay_by, started_at, stripe_customer FROM subscriptions"))[0],
    await q<{ period: string; status: string; signed: Date | null }>("SELECT p.period, p.status, (SELECT max(at) FROM audit WHERE proposal_id = p.proposal_id AND kind = 'transition' AND outcome = 'APPROVED') AS signed FROM proposals p WHERE p.operation = 'close_month' ORDER BY p.period"),
    (await q<{ n: number }>("SELECT count(*)::int AS n FROM questions WHERE status = 'waiting'"))[0]!.n,
    await q<{ period: string; band: string; reported_at: Date | null; disputed_at: Date | null; credited_at: Date | null }>("SELECT period, band, reported_at, disputed_at, credited_at FROM charges ORDER BY period, band"),
  ] as const);
  console.log(`\nShop ${company_id}`);
  console.log(`  Plan:       ${plan ? `${plan.status}, by ${plan.pay_by}, since ${time(plan.started_at)}` : "none"}`);
  console.log(`  Questions:  ${waiting} still wait for the owner`);
  if (!closes.length) console.log("  Close:      nothing was sent to the accountant yet");
  for (const c of closes) {
    const free = c.signed && plan?.started_at && c.signed < plan.started_at;
    console.log(`  Close:      ${c.period} ${c.status === "PENDING" ? "waits for the accountant to sign" : c.status}, signed: ${time(c.signed)}${free ? ". That was before the plan began, so it is free" : ""}`);
  }
  for (const m of months) console.log(`  Charge:     ${m.period} ${m.band}, told Stripe: ${time(m.reported_at)}, disputed: ${time(m.disputed_at)}, credit: ${time(m.credited_at)}`);
  if (!months.length) console.log("  Charge:     none yet");
  if (!plan?.stripe_customer || !process.env.STRIPE_KEY) continue;
  const stripe = testStripe(process.env.STRIPE_KEY.trim());
  const account = await stripe.accounts.retrieveCurrent();
  console.log(`  At Stripe:  in "${account.settings?.dashboard?.display_name ?? account.id}"\n              https://dashboard.stripe.com/${account.id}/test/customers/${plan.stripe_customer}`);
}
