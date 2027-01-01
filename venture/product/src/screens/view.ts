// Why: exactly what a screen shows, worked out on the server, and never more than fits.
import type { Proposal } from "../dsor/door.ts";
import type { Caller, Entry, LedgerPort } from "../dsor/port.ts";

/** The most a screen is sent, in bytes. AI apps cut longer answers off, and a cut-off month must not be signed. */
export const BUDGET = 40_000;

export type Choice = "suggestion" | "change" | "unknown";
export type Draft = { choice: Choice; text: string | null };
export type QuestionView = {
  id: string; about: string; question: string;
  date: string | null; amount: string | null; currency: string | null; reference: string | null;
  /** Money went out, so there should be a bill. */ billWanted: boolean;
  suggestion: { answer: string; why: string } | null; draft: Draft | null;
};
export type QuestionsView = { readAt: string; mayAnswer: boolean; more: number; questions: QuestionView[] };
export type ApprovalView = {
  proposalId: string; title: string; reason: string;
  bank: { opening: string; closing: string; currency: string } | null;
  receipt: string | null; entryCount: number; leftOut: number;
  openLines: { line: string; why: string }[];
  entries: EntryRow[];
  /** Recorded during the month, such as small expenses nobody had to approve. */
  booked: EntryRow[]; bookedCount: number;
  /** A shop's own records that wait to come in. Shown on our page only. */
  records?: { title: string; rows: string[][] }[];
};
type EntryRow = { date: string; what: string; from: string; into: string; amount: string };

const several = (lines: { account?: string | undefined }[]) => new Set(lines.map((l) => l.account)).size > 1;
const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;

/** As many as fit after what is already there, from the first on. */
export function thatFit<T>(items: T[], rest: unknown, budget = BUDGET): T[] {
  let left = budget - bytes(rest) - 100; // for the counts that change
  const end = items.findIndex((item) => (left -= bytes(item) + 1) < 0);
  return end < 0 ? items : items.slice(0, end);
}

/** What the accountant signs: read from the stored proposal, with names instead of codes. */
export async function approvalView(books: LedgerPort, caller: Caller, p: Proposal): Promise<ApprovalView> {
  const { entries, openLines = [], booked = [], receipt, closes, records } = p.payload.posting;
  const [accounts, statement, lines] = await Promise.all([books.listAccounts(caller), books.statement(caller, p.period), books.listTransactions(caller, p.period)]);
  const name = (code: string) => accounts.find((a) => a.code === code)?.name ?? code;
  const bankLine = (id: string) => {
    const l = lines.find((x) => x.bankId === id);
    return l ? `${l.date}, ${l.money.amount} ${l.money.currency} ${l.direction}${several(lines) && l.account ? `, ${l.account}` : ""}, ${l.reference}` : id;
  };
  const row = (e: Entry): EntryRow => ({ date: e.date, what: e.description, from: name(e.credit), into: name(e.debit), amount: `${e.money.amount} ${e.money.currency}` });
  return {
    proposalId: p.proposalId, title: closes ? `Closing ${p.period}` : records ? `Records for ${p.period}` : entries.some((e) => e.undoes) ? "Take back an expense" : "One expense", reason: p.reason,
    bank: records?.statement ? { opening: records.statement.opening, closing: records.statement.closing, currency: records.currency } : closes && statement ? { opening: statement.opening, closing: statement.closing, currency: statement.currency } : null,
    receipt: receipt ? `${receipt.supplier}, ${receipt.date}, ${receipt.money.amount} ${receipt.money.currency}` : null,
    entryCount: entries.length, leftOut: 0,
    openLines: openLines.map((l) => ({ line: bankLine(l.bankId), why: l.why })),
    entries: entries.map(row), booked: booked.map(row), bookedCount: booked.length,
    ...(records && { records: [
      ...(records.statement?.parts && records.statement.parts.length > 1 ? [{ title: `Bank accounts: ${records.statement.parts.length}`, rows: [["Account", "At the start", "At the end"], ...records.statement.parts.map((b) => [b.name, b.opening, b.closing])] }] : []),
      { title: `Bank lines: ${records.lines.length}`, rows: [["Date", ...(several(records.lines) ? ["Account"] : []), "The bank says", "In or out", "Amount"], ...records.lines.map((l) => [l.date, ...(several(records.lines) ? [l.account ?? ""] : []), `${l.reference}${l.isReversal ? " (money back)" : ""}`, l.direction, `${l.money.amount} ${l.money.currency}`])] },
      { title: `New accounts: ${records.accounts.length}`, rows: [["Code", "Name", "Kind", "Hidden from viewers"], ...records.accounts.map((a) => [a.code, a.name, a.kind, a.ownerOnly ? "yes" : "no"])] },
      { title: `Unpaid invoices and bills: ${records.documents.length}`, rows: [["Number", "Kind", "Expected", "Account", "Amount"], ...records.documents.map((d) => [d.number, d.kind.replace("_", " "), d.expectedDate, d.account, `${d.open.amount} ${d.open.currency}`])] },
    ] }),
  };
}

/** The same, cut to the budget. What is open comes first, because that needs judgment. */
export function withinBudget(view: ApprovalView, rest: unknown): ApprovalView {
  const frame = { ...view, openLines: [], booked: [], entries: [] };
  const openLines = thatFit(view.openLines, [frame, rest]);
  const booked = openLines.length < view.openLines.length ? [] : thatFit(view.booked, [frame, rest, openLines]);
  const entries = openLines.length + booked.length < view.openLines.length + view.booked.length ? [] : thatFit(view.entries, [frame, rest, openLines, booked]);
  const all = view.openLines.length + view.booked.length + view.entries.length;
  return { ...view, openLines, booked, entries, leftOut: all - openLines.length - booked.length - entries.length };
}
