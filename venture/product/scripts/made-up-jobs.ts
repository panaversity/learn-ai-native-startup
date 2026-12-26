// Why: fifty made-up jobs in five made-up shops, to see that the weekly report adds up before anyone real is in it.
// Run it on a local or dev database, as the owner of the tables: OWNER_URL=... npm run made-up-jobs
// The shops never count: `counted` stays false. The costs are the estimates of docs/cost-report.md, not a bill.
import { database, type Query } from "../src/db.ts";

const url = process.env.OWNER_URL;
if (!url) throw new Error("Set OWNER_URL to the tables' owner, on a local or dev database");
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname) && !process.argv.includes("--this-is-the-dev-branch")) throw new Error("This isn't a local database. If it is the dev branch, say so with --this-is-the-dev-branch");

const FIRST = Date.parse("2026-09-07T09:00:00Z"); // a Monday
const at = (day: number) => new Date(FIRST + day * 86_400_000);
const MODEL = "anthropic/claude-sonnet-5-5";

type Close = { period: string; start: number; decided: number; ok: boolean; minutes: number | null };
type Expenses = { small: number[]; asked: { day: number; ok: boolean }[] };
const close = (period: string, start: number, decided: number, ok = true, minutes: number | null = 40): Close => ({ period, start, decided, ok, minutes });
/** Five shops that go differently, written down before the report was run. Days count from Monday 7 September. */
const SHOPS: ({ id: string; opened: number; closes: Close[] } & Expenses)[] = [
  // Goes well: three months signed in time.
  { id: "made-up-bakery", opened: 0, closes: [close("2026-08", 2, 8, true, 55), close("2026-09", 25, 30, true, 40), close("2026-10", 56, 60, true, 30)], small: [1, 3, 9, 15, 22, 29, 36, 44], asked: [{ day: 10, ok: true }, { day: 31, ok: true }] },
  // Sent back once, then signed. Comes back a second month, and not a third.
  { id: "made-up-toyshop", opened: 0, closes: [close("2026-08", 3, 9, false, 70), close("2026-08", 10, 15, true, 45), close("2026-09", 26, 33, true, null)], small: [2, 8, 12, 20, 27], asked: [{ day: 13, ok: false }, { day: 24, ok: true }] },
  // Signed after 26 days, so it was never activated.
  { id: "made-up-grocer", opened: 7, closes: [close("2026-09", 26, 33, true, 80)], small: [8, 16, 25, 33, 40, 47], asked: [{ day: 17, ok: false }] },
  // Curious for one evening.
  { id: "made-up-florist", opened: 7, closes: [], small: [7, 7, 7], asked: [] },
  // New: most of its windows aren't over.
  { id: "made-up-bookshop", opened: 49, closes: [close("2026-10", 56, 61, true, 50)], small: [50, 51, 52, 53, 54, 56, 57, 58, 59, 60, 61], asked: [{ day: 51, ok: true }, { day: 57, ok: true }, { day: 58, ok: false }, { day: 59, ok: true }] },
];

let jobs = 0;
async function add(q: Query, shop: (typeof SHOPS)[number]) {
  const c = shop.id;
  await q("INSERT INTO companies (company_id, name, currency, opened_at, counted) VALUES ($1, 'Made-up shop', 'USD', $2, false)", [c, at(shop.opened)]);
  await q("INSERT INTO members VALUES ($1, 'olive', 'owner'), ($1, 'rae', 'reviewer')", [c]);

  const usage = (key: string, id: string, day: number, part: string, work: string, more: { tokens?: [number, number]; cost?: number; ok?: boolean; minutes?: number | null } = {}) =>
    q("INSERT INTO usage (company_id, usage_key, correlation_id, job, part, work, model, input_tokens, output_tokens, cost_usd, outcome, review_minutes, at, activity) VALUES ($1, $2, $3, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)",
      [c, key, id, part, work, more.tokens ? MODEL : null, more.tokens?.[0] ?? 0, more.tokens?.[1] ?? 0, more.cost ?? 0, more.ok === undefined ? null : more.ok ? "accepted" : "corrected", more.minutes ?? null, at(day), more.tokens ? "converse" : null]);
  const decided = async (id: string, operation: string, period: string, day: number, ok: boolean) => {
    await q("INSERT INTO proposals (company_id, proposal_id, idempotency_key, operation, period, payload, payload_hash, requested_by, reason, status, reviewer_id, expires_at, conversation_id, correlation_id) VALUES ($1, $2, $2, $3, $4, '{}', 'x', 'olive', 'made up', $5, 'rae', $6, 'made-up', $2)", [c, id, operation, period, ok ? "COMMITTED" : "REJECTED", at(day + 7)]);
    await q("INSERT INTO audit (company_id, at, kind, operation, outcome, member_id, via, proposal_id) VALUES ($1, $2, 'transition', $3, $4, 'rae', 'direct', $5)", [c, at(day), operation, ok ? "APPROVED" : "REJECTED", id]);
  };
  const expense = async (n: number, day: number, ok?: boolean) => {
    const id = `${c}-expense-${n}`;
    jobs += 1;
    await q("INSERT INTO assignments (company_id, assignment_id, conversation_id, member_id, request, created_at, correlation_id) VALUES ($1, $2, 'made-up', 'olive', 'A made-up expense', $3, $2)", [c, id, at(day)]);
    // Two calls of the model, and two more after the accountant's decision, about $0.007 each.
    const calls = (from: number, on: number) => Promise.all([from, from + 1].map((x) => usage(`${id}-${x}`, id, on, "model", "message", { tokens: [3_200, 60], cost: 0.007 })));
    await calls(1, day);
    if (ok === undefined) return;
    await decided(id, "record_expense", "2026-10", day + 1, ok);
    await usage(`${id}-review`, id, day + 1, "review", "record_expense", { ok });
    await calls(3, day + 1);
  };

  let n = 0;
  for (const day of shop.small) await expense((n += 1), day);
  for (const x of shop.asked) await expense((n += 1), x.day, x.ok);
  const run = new Map<string, number>();
  for (const x of shop.closes) {
    const r = (run.get(x.period) ?? 0) + 1;
    run.set(x.period, r);
    const id = `${c}-close-${x.period}-${r}`;
    jobs += 1;
    await q("INSERT INTO matters (company_id, matter_id, member_id, run, status) VALUES ($1, $2, 'olive', $3, $4) ON CONFLICT (company_id, matter_id) DO UPDATE SET run = EXCLUDED.run, status = EXCLUDED.status", [c, x.period, r, x.ok ? "closed" : "sent_back"]);
    await q("INSERT INTO jobs (company_id, job_id, matter_id, run, member_id, status, started_at, changed_at, correlation_id) VALUES ($1, $2, $3, $4, 'olive', $5, $6, $7, $2)", [c, id, x.period, r, x.ok ? "closed" : "sent_back", at(x.start), at(x.decided)]);
    await usage(`${id}-call`, id, x.start, "call", "start_close");
    await decided(id, "close_month", x.period, x.decided, x.ok);
    await usage(`${id}-review`, id, x.decided, "review", "close_month", { ok: x.ok, minutes: x.minutes });
    await usage(`${id}-end`, id, x.decided, "process", "close");
  }
}

const db = database(url);
for (const shop of SHOPS) await db.tx(shop.id, (q) => add(q, shop));
console.log(`Added ${jobs} made-up jobs in ${SHOPS.length} made-up shops.`);
if (jobs !== 50) throw new Error("It should be fifty");
