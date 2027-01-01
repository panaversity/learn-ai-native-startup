// Why: answers to questions about money. The model chooses the question; code does the adding, exactly,
// and says which entries it used, for which month, as of when, and what is missing.
import { z } from "zod";
import { type Account, type BookedEntry, type Caller, type LedgerPort, Period } from "./dsor/port.ts";
import { fromMinor, toMinor } from "./money.ts";
import type { Role } from "./roles.ts";

export const Question = z.strictObject({
  ask: z.enum(["spend", "income", "profit", "cash"]).describe("spend: costs. income: sales and other income. profit: income less costs. cash: what the bank statement ends with"),
  period: Period,
  compareTo: Period.optional().describe("Another month, for a question like 'more than in October?'"),
  groupBy: z.enum(["category", "supplier"]).optional().describe("For spend or income only"),
  only: z.string().trim().min(2).max(100).optional().describe("For spend or income only: one category, supplier or thing, in one or two words, such as flour"),
}).refine((q) => q.ask === "spend" || q.ask === "income" || (!q.groupBy && !q.only), "groupBy and only work with spend or income");
export type Question = z.infer<typeof Question>;

const Total = z.string().nullable().describe("An exact amount, or null if it isn't known. Null is not zero");
export const Answer = z.object({
  ask: Question.shape.ask, period: Period, currency: z.string(), total: Total,
  asOf: z.string().describe("The day the books were read"),
  closed: z.boolean().describe("False: the month isn't signed yet, so this can change"),
  source: z.string(),
  gaps: z.array(z.string()).describe("What is missing. Tell the person"),
  compared: z.object({ period: Period, total: Total, change: Total, closed: z.boolean(), gaps: z.array(z.string()) }).optional(),
  groups: z.array(z.object({ name: z.string(), total: z.string(), entries: z.int() })).optional(),
  entries: z.array(z.object({ id: z.string(), date: z.string(), amount: z.string(), category: z.string(), description: z.string(), supplier: z.string().optional() })),
  entryCount: z.int(),
});
export type Answer = z.infer<typeof Answer>;

type Books = Read & { role: Role; currency: string; today: string };
type Read = { ledger: LedgerPort; caller: Caller };
export const readMonth = ({ ledger, caller }: Read, period: string) =>
  Promise.all([ledger.listAccounts(caller), ledger.listBooked(caller, period), ledger.listTransactions(caller, period), ledger.statement(caller, period)]);
type Line = { entry: BookedEntry; account: Account; minor: bigint };
type Month = { total: bigint | null; lines: Line[]; closed: boolean; gaps: string[] };

const SHOWN = 50;
const sum = (lines: Line[]) => lines.reduce((s, l) => s + l.minor, 0n);
export const canSeeAll = (role: Role) => role !== "viewer";
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** What was booked to accounts of one kind. A refund takes away from it. */
function linesOf(entries: BookedEntry[], accounts: Account[], kind: "expense" | "income"): Line[] {
  const byCode = new Map(accounts.filter((a) => a.kind === kind).map((a) => [a.code, a]));
  return entries.flatMap((entry) =>
    ([["debit", 1n], ["credit", -1n]] as const).flatMap(([side, sign]) => {
      const account = byCode.get(entry[side]);
      return account ? [{ entry, account, minor: toMinor(entry.money.amount) * (kind === "expense" ? sign : -sign) }] : [];
    }));
}

function matching(lines: Line[], accounts: Account[], only: string): Line[] {
  const word = only.toLowerCase();
  const named = accounts.filter((a) => [a.code, a.name].some((n) => n.toLowerCase() === word));
  if (named.length) return lines.filter((l) => named.includes(l.account));
  return lines.filter((l) => [l.entry.description, l.entry.supplier ?? "", l.account.name].some((t) => t.toLowerCase().includes(word)));
}

async function month(q: Question, period: string, b: Books, read = readMonth(b, period)): Promise<Month> {
  const { role } = b;
  const [accounts, all, bankLines, statement] = await read;
  const closed = statement?.closed === true;
  const hidden = !canSeeAll(role) && accounts.some((a) => a.ownerOnly);
  // Said whenever such an account exists, so that it doesn't tell whether anything is booked there.
  const LEFT_OUT = "Accounts that this role can't see are left out";
  // From cash or profit, and what is shown, anyone could work out what isn't.
  if (hidden && (q.ask === "cash" || q.ask === "profit")) return { total: null, lines: [], closed, gaps: [LEFT_OUT] };
  if (q.ask === "cash") {
    return statement?.currency === b.currency
      ? { total: toMinor(statement.closing), lines: [], closed, gaps: [`${(statement.parts?.length ?? 1) > 1 ? `These are the shop's ${statement.parts!.length} bank accounts together` : "This is the bank account only"}. Cash in the till isn't counted`] }
      : { total: null, lines: [], closed, gaps: [`There is no bank statement for ${period}`] };
  }

  const gaps: string[] = [];
  const entries = all.filter((e) => e.money.currency === b.currency);
  if (entries.length < all.length) gaps.push(`${all.length - entries.length === 1 ? "1 entry" : `${all.length - entries.length} entries`} in another currency left out`);
  if (!statement) gaps.push(`There is no bank statement for ${period}`);
  const booked = new Set(all.map((e) => e.bankId));
  const waiting = bankLines.filter((l) => !booked.has(l.bankId)).length;
  if (waiting) gaps.push(`${count(waiting, "bank line")} not booked yet, so not counted`);
  const unsorted = entries.filter((e) => e.debit === "unsorted" || e.credit === "unsorted").length;
  if (unsorted) gaps.push(`${unsorted === 1 ? "1 entry has" : `${unsorted} entries have`} no category yet, so not counted`);

  const kinds = q.ask === "profit" ? (["income", "expense"] as const) : ([q.ask === "spend" ? "expense" : "income"] as const);
  let lines = kinds.flatMap((kind) => linesOf(entries, accounts, kind).map((l) => (q.ask === "profit" && kind === "expense" ? { ...l, minor: -l.minor } : l)));
  if (hidden) {
    gaps.push(LEFT_OUT);
    lines = lines.filter((l) => !l.account.ownerOnly);
  }
  if (q.only) lines = matching(lines, accounts.filter((a) => canSeeAll(role) || !a.ownerOnly), q.only);
  return { total: lines.length ? sum(lines) : null, lines, closed, gaps };
}

const money = (minor: bigint | null) => (minor === null ? null : fromMinor(minor));

/** `read` is the month, if the caller has read it already. */
export async function answerFromBooks(q: Question, b: Books, read?: ReturnType<typeof readMonth>): Promise<Answer> {
  const [now, then] = await Promise.all([month(q, q.period, b, read), q.compareTo ? month(q, q.compareTo, b) : null]);
  const groups = new Map<string, Line[]>();
  if (q.groupBy) for (const l of now.lines) {
    const name = q.groupBy === "category" ? l.account.name : (l.entry.supplier ?? "Supplier not recorded");
    groups.set(name, [...(groups.get(name) ?? []), l]);
  }
  return {
    ask: q.ask, period: q.period, currency: b.currency, total: money(now.total), asOf: b.today, closed: now.closed,
    source: q.ask === "cash" ? `the bank statement for ${q.period}` : `the shop's books for ${q.period}`,
    gaps: now.gaps,
    ...(then && { compared: { period: q.compareTo!, total: money(then.total), change: now.total === null || then.total === null ? null : fromMinor(now.total - then.total), closed: then.closed, gaps: then.gaps } }),
    ...(q.groupBy && { groups: [...groups].map(([name, lines]) => ({ name, minor: sum(lines), entries: lines.length })).sort((a, z) => (a.minor > z.minor ? -1 : a.minor < z.minor ? 1 : 0)).map(({ minor, ...g }) => ({ ...g, total: fromMinor(minor) })) }),
    entries: now.lines.slice(0, SHOWN).map(({ entry, account, minor }) => ({ id: entry.id, date: entry.date, amount: fromMinor(minor), category: account.name, description: entry.description, ...(entry.supplier && { supplier: entry.supplier }) })),
    entryCount: now.lines.length,
  };
}

const NAMES = { spend: "Spending", income: "Income", profit: "Profit", cash: "Cash in the bank" };

/** The answer in a few sentences. It repeats no text from the records. */
export function inWords(a: Answer, asked: Question): string {
  const about = asked.only ? " on what you asked about" : "";
  const parts = [
    a.total !== null ? `${NAMES[a.ask]}${about} in ${a.period}: ${a.total} ${a.currency}${a.ask === "cash" ? ", at the end of the month" : `, from ${a.entryCount === 1 ? "1 entry" : `${a.entryCount} entries`}`}.`
      : a.ask === "cash" || a.ask === "profit" ? `I can't say. ${NAMES[a.ask]} for ${a.period} isn't known here.`
      : `Nothing${about} is booked as ${a.ask === "spend" ? "spending" : "income"} in ${a.period}. That isn't the same as none.`,
    `Read on ${a.asOf} from ${a.source}.`,
    a.closed ? "The month is closed." : "The month isn't closed, so this can change.",
  ];
  if (a.compared) parts.push(a.compared.change !== null ? `In ${a.compared.period} it was ${a.compared.total}, so the change is ${a.compared.change}.` : `It can't be compared with ${a.compared.period}, because one of the two isn't known.`);
  for (const gap of new Set([...a.gaps, ...(a.compared?.gaps.map((g) => `For ${a.compared!.period}: ${g}`) ?? [])])) parts.push(`${gap}.`);
  if (a.entryCount > a.entries.length) parts.push(`Only the first ${a.entries.length} entries are listed.`);
  return parts.join(" ");
}

/** One month on one page, for the owner and the accountant. */
export async function monthReport(period: string, b: Books) {
  const read = readMonth(b, period); // once, so that the four parts agree with each other
  const ask = (q: Partial<Question> & Pick<Question, "ask">) => answerFromBooks({ ...q, period }, b, read);
  const [income, spend, profit, cash] = await Promise.all([ask({ ask: "income", groupBy: "category" }), ask({ ask: "spend", groupBy: "category" }), ask({ ask: "profit" }), ask({ ask: "cash" })]);
  return { period, currency: b.currency, asOf: b.today, closed: profit.closed, income: income.total, incomeByCategory: income.groups, spending: spend.total, spendingByCategory: spend.groups, profit: profit.total, cashInBank: cash.total, gaps: profit.gaps };
}
