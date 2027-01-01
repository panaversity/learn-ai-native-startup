// Why: bills paid by bank transfer. A person looks at our bank account and writes down here what arrived.
//   npm run bills                                                        who has a plan, and what waits
//   npm run bills -- --company ID --agree                                they signed the agreement: work may start
//   npm run bills -- --company ID --period 2026-11 --paid 5000           the money is in our account
//   npm run bills -- --company ID --period 2026-11 --half "No bills came for nine payments"
//   npm run bills -- --company ID --period 2026-11 --given-back          we sent back what was taken off
//   npm run bills -- --company ID --end                                  the plan ends. What is owed stays owed
// OWNER_URL is the tables' owner. No account number, name or reference of a bank belongs here.
import { parseArgs } from "node:util";
import { OPEN, standingOf, TO_GIVE_BACK, words } from "../src/billing/plans.ts";
import { agree, billHalf, end, givenBack, paid } from "../src/billing/transfer.ts";
import { database } from "../src/db.ts";

const { values: v } = parseArgs({ options: { company: { type: "string" }, period: { type: "string" }, agree: { type: "boolean" }, end: { type: "boolean" }, paid: { type: "string" }, half: { type: "string" }, "given-back": { type: "boolean" } } });
if (!process.env.OWNER_URL) throw new Error("Set OWNER_URL (the tables' owner)");
const db = database(process.env.OWNER_URL);
const asked = [v.agree, v.end, v.paid, v.half, v["given-back"]].filter((x) => x !== undefined).length;
if (v.company || asked) {
  if (!v.company || asked !== 1) throw new Error("Give --company and one thing to do");
  const ofMonth = !v.agree && !v.end;
  if (ofMonth && !/^\d{4}-(0[1-9]|1[0-2])$/.test(v.period ?? "")) throw new Error("Give --period as 2026-11");
  if (v.half !== undefined && !v.half.trim()) throw new Error("Say what was missing: the shop reads it");
  const no = await db.tx(v.company, async (q) => {
    if (!(await q("SELECT 1 FROM companies")).length) return "There is no such shop";
    if (v.agree) return (await agree(q, v.company!)) ? "" : "It has a plan already";
    if (v.end) return (await end(q)) ? "" : "It has no plan by bank transfer";
    if (v.paid !== undefined) return paid(q, v.period!, v.paid);
    if (v.half !== undefined) return billHalf(q, v.company!, v.period!, v.half.trim());
    return (await givenBack(q, v.period!)) ? "" : "Nothing is to be given back for that month";
  });
  console.log(no ? `Nothing was changed. ${no}.` : "Done.");
  process.exitCode = no ? 1 : 0;
} else {
  for (const { company_id } of await db.tx("", (q) => q<{ company_id: string }>("SELECT company_id FROM company_ids ORDER BY 1"))) await db.tx(company_id, async (q) => {
    const s = await standingOf(q, Date.now());
    if (s.payBy !== "transfer") return;
    console.log(`${company_id}  ${s.status}${s.until ? `, new work until ${s.until.toISOString().slice(0, 10)}` : ""}`);
    for (const c of await q<{ period: string; band: string; amount: string; currency: string; back: boolean }>(`SELECT period, band, CASE WHEN ${OPEN} THEN amount - off ELSE off END::text AS amount, currency, NOT (${OPEN}) AS back FROM charges
      WHERE (${OPEN}) OR (${TO_GIVE_BACK}) ORDER BY period, band`)) console.log(`  ${c.period}  ${c.band}  ${words(c.amount, c.currency)}  ${c.back ? "to give back" : "waits for payment"}`);
  });
}
