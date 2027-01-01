// Why: a person decides a dispute, never the worker and never by itself.
//   npm run disputes                                                       those that wait for us
//   npm run disputes -- --company ID --period 2026-11 --outcome upheld --mistakes 2 --answer "Two lines were sorted wrong"
// Upheld: PKR 500 comes off for each mistake. By card it is a credit within ten minutes. By transfer the bill is smaller, or `npm run bills` says what to give back. OWNER_URL is the tables' owner.
import { parseArgs } from "node:util";
import { decideDispute } from "../src/billing/billing.ts";
import { database } from "../src/db.ts";

const { values: v } = parseArgs({ options: { company: { type: "string" }, period: { type: "string" }, outcome: { type: "string" }, answer: { type: "string" }, mistakes: { type: "string" } } });
if (!process.env.OWNER_URL) throw new Error("Set OWNER_URL (the tables' owner)");
const db = database(process.env.OWNER_URL);
if (v.company) {
  if (!v.period || !v.answer?.trim() || (v.outcome !== "upheld" && v.outcome !== "refused")) throw new Error("Give --company, --period, --outcome upheld or refused, and --answer: the shop reads it");
  const done = await db.tx(v.company, (q) => decideDispute(q, v.company!, v.period!, v.outcome as "upheld" | "refused", v.answer!.trim(), Number(v.mistakes ?? 0)));
  console.log(done ? "Done. The owner is told." : "Nothing was changed: no dispute waits for that shop and month.");
} else {
  // Sent, and no answer came for a day. Look at the customer's usage at Stripe, then set reported_at, or clear tried_at, by hand.
  const shops = await db.tx("", (q) => q<{ company_id: string }>("SELECT company_id FROM company_ids ORDER BY 1"));
  for (const { company_id } of shops) {
    const open = await db.tx(company_id, (q) => q<{ period: string; amount: string; currency: string; disputed_at: Date; dispute_note: string }>("SELECT period, amount::text, currency, disputed_at, dispute_note FROM charges WHERE disputed_at IS NOT NULL AND dispute_outcome IS NULL ORDER BY disputed_at"));
    for (const u of await db.tx(company_id, (q) => q<{ period: string }>("SELECT period FROM charges WHERE reported_at IS NULL AND tried_at < now() - interval '23 hours'"))) console.log(`${company_id}  ${u.period}  we don't know if Stripe has this month`);
    for (const d of open) console.log(`${company_id}  ${d.period}  ${d.amount} ${d.currency}  since ${d.disputed_at.toISOString().slice(0, 10)}\n  ${d.dispute_note}`);
  }
}
