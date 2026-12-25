// Why: a screen around one question. The model names approved parts and what each shows, from fixed lists. It never
// gives a number, a name or a shop: the server reads every value as the signed-in person.
import type { z } from "zod";
import { type Answer, answerFromBooks, type Question, readMonth } from "./books.ts";
import { fromMinor, toMinor } from "./money.ts";
import { MEANING } from "./tools/meaning.ts";
import type { ToolContext } from "./tools/tool.ts";
import type { Asked, Dashboard, Layout, Money, Shown } from "./screens/layout.ts";
import { BUDGET, thatFit } from "./screens/view.ts";

const MOST_MONTHS = 24;
const ROWS = 8;
const ITEMS = 10;

const NAME = { income: "Income", spending: "Spending", profit: "Profit", cash: "Cash in the bank" };
const COMPARED = {
  spending_by_category: { title: "Spending by category", ask: "spend", groupBy: "category" },
  spending_by_supplier: { title: "Spending by supplier", ask: "spend", groupBy: "supplier" },
  income_by_category: { title: "Income by category", ask: "income", groupBy: "category" },
} as const;
const askOf = (show: z.infer<typeof Money>): Question["ask"] => (show === "spending" ? "spend" : show);

/** The months up to and with `to`, oldest first. */
export function monthsTo(to: string, count: number): string[] {
  const [year, month] = to.split("-").map(Number) as [number, number];
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, month - count + i, 1)).toISOString().slice(0, 7));
}
const monthsOf = (p: Asked): string[] => (p.part === "to_do" ? [] : "to" in p ? monthsTo(p.to, p.months) : [p.period, ...(p.against ? [p.against] : [])]);
export const tooMany = (parts: Asked[]) => new Set(parts.flatMap(monthsOf)).size > MOST_MONTHS;

const short = (text: string, most = 80) => (text.length > most ? `${text.slice(0, most - 1)}…` : text);
const titleOf = (p: Asked) => (p.part === "figure" || p.part === "trend" ? NAME[p.show] : p.part === "comparison" ? COMPARED[p.show].title : p.part === "status_board" ? "The months" : p.show === "open_questions" ? "Questions for the owner" : "Months to sign");
const notShown = (p: Asked, why: string): Shown => ({ part: "not_shown", title: titleOf(p), why });

type Ask = (q: Question) => Promise<Answer>;
type MoneyPart = Extract<Asked, { part: "figure" | "comparison" | "trend" }>;
const isMoney = (p: Asked): p is MoneyPart => p.part === "figure" || p.part === "comparison" || p.part === "trend";

async function moneyPart(p: MoneyPart, ask: Ask): Promise<Shown> {
  const title = titleOf(p);
  if (p.part === "trend") {
    const months: Answer[] = [];
    for (const period of monthsTo(p.to, p.months)) months.push(await ask({ ask: askOf(p.show), period }));
    const gaps = months.flatMap((m) => m.gaps.map((g) => (g.includes(m.period) || g.startsWith("Accounts") || g.startsWith("This is") ? g : `For ${m.period}: ${g}`)));
    return { part: "trend", title, source: p.show === "cash" ? "the bank statements" : "the shop's books", gaps: [...new Set(gaps)], points: months.map((m) => ({ period: m.period, amount: m.total, closed: m.closed })) };
  }
  if (p.part === "figure") {
    const a = await ask({ ask: askOf(p.show), period: p.period, ...(p.against && { compareTo: p.against }) });
    const gaps = [...a.gaps, ...(a.compared?.gaps.map((g) => `For ${a.compared!.period}: ${g}`) ?? [])];
    return { part: "figure", title, source: a.source, gaps, period: p.period, amount: a.total, closed: a.closed, against: a.compared ? { period: a.compared.period, amount: a.compared.total, change: a.compared.change } : null };
  }
  const { ask: what, groupBy } = COMPARED[p.show];
  const now = await ask({ ask: what, groupBy, period: p.period });
  const then = p.against ? await ask({ ask: what, groupBy, period: p.against }) : null;
  const before = new Map(then?.groups?.map((g) => [g.name, g.total]));
  const gone = [...before.keys()].filter((name) => !now.groups!.some((g) => g.name === name));
  const all = [...now.groups!.map((g) => ({ name: g.name, amount: g.total as string | null })), ...gone.map((name) => ({ name, amount: null }))].map((r) => ({ ...r, before: before.get(r.name) ?? null }));
  const rows = all.length > ROWS + 1 ? all.slice(0, ROWS) : all;
  const rest = all.slice(rows.length);
  const add = (amounts: (string | null)[]) => (amounts.some((x) => x !== null) ? fromMinor(amounts.reduce((s, x) => s + (x === null ? 0n : toMinor(x)), 0n)) : null);
  if (rest.length) rows.push({ name: `${rest.length} others`, amount: add(rest.map((r) => r.amount)), before: add(rest.map((r) => r.before)) });
  return {
    part: "comparison", title, source: now.source, gaps: [...now.gaps, ...(then?.gaps.map((g) => `For ${then.period}: ${g}`) ?? [])], period: p.period, against: p.against ?? null, total: now.total, closed: now.closed,
    rows: rows.map((r) => ({ ...r, name: short(r.name) })),
  };
}

async function statusBoard(p: Extract<Asked, { part: "status_board" }>, t: ToolContext): Promise<Shown> {
  const months = monthsTo(p.to, p.months);
  const out = await t.door.read(t.caller, "get_close_status", async (books) => {
    const statements = [];
    for (const m of months) statements.push(await books.statement(t.caller, m));
    return { statements, matters: await t.db.tx(t.caller.companyId, (q) => q<{ matter_id: string; status: string; job_id: string | null }>("SELECT m.matter_id, m.status, j.job_id FROM matters m LEFT JOIN jobs j ON j.matter_id = m.matter_id AND j.run = m.run WHERE m.matter_id = ANY($1)", [months])) };
  });
  if (out.status !== "OK") return notShown(p, out.reason);
  const { statements, matters } = out.value;
  return {
    part: "status_board", title: titleOf(p), source: "the case file of each month", gaps: months.filter((_, i) => !statements[i]).map((m) => `There is no bank statement for ${m}`),
    months: months.map((period, i) => {
      const matter = matters.find((m) => m.matter_id === period);
      const status = statements[i]?.closed ? "closed" : (matter?.status ?? "not_started");
      return { period, status, says: (MEANING[status] ?? status).split(". ")[0]!, jobId: matter?.job_id ?? null };
    }),
  };
}

async function toDo(p: Extract<Asked, { part: "to_do" }>, t: ToolContext): Promise<Shown> {
  const questions = p.show === "open_questions";
  // The same role as the tool that a click calls.
  const out = await t.door.read(t.caller, questions ? "list_open_questions" : "review_close", () => t.db.tx(t.caller.companyId, (q) => q<{ id: string; label: string; detail: string }>(questions
    ? "SELECT q.question_id AS id, q.question AS label, coalesce(to_char(l.date, 'YYYY-MM-DD') || ', ' || l.amount || ' ' || l.currency, '') AS detail FROM questions q LEFT JOIN bank_lines l ON l.bank_id = q.subject WHERE q.status = 'waiting' ORDER BY l.date, q.subject"
    : "SELECT period AS id, 'Check and sign ' || period AS label, 'until ' || to_char(expires_at, 'YYYY-MM-DD') AS detail FROM proposals WHERE operation = 'close_month' AND status = 'PENDING' AND expires_at > now() ORDER BY period")));
  if (out.status !== "OK") return notShown(p, out.reason);
  const items = thatFit(out.value.slice(0, ITEMS).map((i) => ({ ...i, label: short(i.label, 300) })), {}, BUDGET / 5);
  return { part: "to_do", title: titleOf(p), source: questions ? "the questions the worker asked" : "the months the worker prepared", gaps: [], kind: p.show, count: out.value.length, items };
}

/** Fills the layout, part by part. A part this person's role can't see says so, and the others stay. */
export async function fill(layout: z.infer<typeof Layout>, t: ToolContext): Promise<Dashboard> {
  const { caller } = t;
  const [role, currency] = [(await t.door.role(caller, caller.memberId)) ?? "viewer", (await t.db.tx(caller.companyId, (q) => q<{ currency: string }>("SELECT currency FROM companies")))[0]!.currency];
  const today = new Date(t.now()).toISOString().slice(0, 10);
  const money = new Map<Asked, Shown>();
  const wanted = layout.parts.filter(isMoney);
  if (wanted.length) {
    const out = await t.door.read(caller, "ask_books", async (ledger) => {
      const b = { ledger, caller, role, currency, today };
      const read = new Map<string, ReturnType<typeof readMonth>>(); // each month once, so that the parts agree with each other
      const month = (period: string) => read.get(period) ?? read.set(period, readMonth(b, period)).get(period)!;
      for (const p of wanted) money.set(p, await moneyPart(p, (q) => answerFromBooks(q, b, month(q.period))));
    });
    if (out.status !== "OK") for (const p of wanted) money.set(p, notShown(p, out.reason));
  }
  const parts: Shown[] = [];
  for (const p of layout.parts) parts.push(isMoney(p) ? money.get(p)! : p.part === "to_do" ? await toDo(p, t) : await statusBoard(p, t));
  return { readAt: new Date(t.now()).toISOString(), currency, asked: layout, parts };
}

/** The same in sentences. It repeats no text from a record: that stays in the facts, marked as data. */
export function dashboardInWords({ currency, readAt, parts }: Dashboard): string {
  const money = (a: string | null) => (a === null ? "not known" : `${a} ${currency}`);
  const say = (p: Shown): string => {
    if (p.part === "not_shown") return `${p.title}: not shown, because ${p.why}.`;
    const gaps = [...new Set(p.gaps)].map((g) => ` ${g}.`).join("");
    if (p.part === "figure") return `${p.title} in ${p.period}: ${money(p.amount)}${p.closed ? "" : ", and the month isn't closed"}.${p.against ? ` In ${p.against.period}: ${money(p.against.amount)}. Change: ${money(p.against.change)}.` : ""}${gaps}`;
    if (p.part === "comparison") return `${p.title} in ${p.period}: ${money(p.total)} in all${p.closed ? "" : ", and the month isn't closed"}. Lines: ${p.rows.length}${p.against ? `, next to ${p.against}` : ""}. Read them from the facts.${gaps}`;
    if (p.part === "trend") return `${p.title} by month: ${p.points.map((x) => `${x.period} ${money(x.amount)}${x.closed ? "" : " (open)"}`).join(", ")}.${gaps}`;
    if (p.part === "status_board") return `${p.title}: ${p.months.map((m) => `${m.period}: ${m.says}`).join(". ")}.${gaps}`;
    return `${p.title}: ${p.count}.${p.count > p.items.length ? ` The first ${p.items.length} are here.` : ""}${p.count ? ` To go on, use ${p.kind === "open_questions" ? "list_open_questions" : "review_close with the month"}.` : ""}`;
  };
  return [`Read on ${readAt.slice(0, 10)}.`, ...parts.map(say)].join("\n");
}
