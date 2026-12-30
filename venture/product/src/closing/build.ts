// Why: turns a month's bank lines into entries, in code. What it can't settle by an exact match or an
// approved rule is asked about, or left open for the reviewer. No model decides anything here.
import type { BankLine, Entry, OpenDocument } from "../dsor/port.ts";
import { type Applied, categoryFor, type Rule } from "../rules/rules.ts";
import { matchAll } from "../tools/reading.ts";

export type Draft = {
  entries: Entry[];
  openLines: { bankId: string; why: string }[];
  questions: { bankId: string; question: string }[];
  rules: Applied[];
};
/** What the owner said about a bank line, or null when they never answered. */
export type Answers = Map<string, string | null>;

/** Expenses told in the chat and paid by card wait in "in-transit". Each can settle one bank line. */
function inTransit(entries: Entry[]): OpenDocument[] {
  const cleared = entries.filter((e) => e.debit === "in-transit").map((e) => `${e.money.amount} ${e.money.currency}`);
  return entries.filter((e) => e.credit === "in-transit").flatMap((e, i) => {
    const at = cleared.indexOf(`${e.money.amount} ${e.money.currency}`);
    if (at >= 0) return cleared.splice(at, 1), [];
    return [{ id: `transit-${i}`, number: `TRANSIT-${i}`, kind: "bill" as const, open: e.money, expectedDate: e.date, account: "in-transit" }];
  });
}

export function buildMonth(m: { lines: BankLine[]; documents: OpenDocument[]; entries: Entry[]; currency: string; rules: Rule[]; answers: Answers; /** The lines whose bill the owner sent. */ bills?: Set<string> }): Draft {
  const draft: Draft = { entries: [], openLines: [], questions: [], rules: [] };
  const booked = new Set(m.entries.map((e) => e.bankId));
  const lines = m.lines.filter((l) => !booked.has(l.bankId));
  const documents = [...m.documents, ...inTransit(m.entries)];
  const matches = matchAll(lines, documents);

  for (const line of lines) {
    const { bankId } = line;
    const book = (account: string, description: string, documentId?: string) =>
      draft.entries.push({
        date: line.date, money: line.money, bankId, description: description.slice(0, 300),
        ...(line.direction === "in" ? { debit: "bank", credit: account } : { debit: account, credit: "bank" }),
        ...(documentId && { documentId }),
      });
    const open = (why: string) => draft.openLines.push({ bankId, why: why.slice(0, 300) });

    const match = matches.get(bankId)!;
    if (match.kind === "match") {
      const document = documents.find((d) => d.id === match.documentId)!;
      const transit = document.account === "in-transit";
      book(document.account, transit ? "Card payment recorded earlier" : `${document.number} settled`, transit ? undefined : document.id);
      continue;
    }
    if (match.kind === "ambiguous") { open("More than one payment or document fits"); continue; }
    if (line.isReversal) { open("Money that came back. It needs a person"); continue; }
    if (line.money.currency !== m.currency) { open(`It is in ${line.money.currency}`); continue; }

    const answer = m.answers.get(bankId);
    if (answer === undefined) {
      const what = line.direction === "out" ? "What did this payment buy" : "What is this money for";
      draft.questions.push({ bankId, question: `${what}: ${line.money.amount} ${line.money.currency} on ${line.date}? The bank calls it "${line.reference.slice(0, 100)}".` });
      continue;
    }
    const bill = line.direction !== "out" ? "" : m.bills?.has(bankId) ? "The bill is here. " : "No bill. ";
    if (answer === null) { open(`${bill}The owner was asked twice more, and gave no answer`); continue; }
    const category = line.direction === "out" ? categoryFor(m.rules, answer) : null;
    if (!category) { open(`${bill}No approved rule covers it. The owner said: ${answer}`); continue; }
    book(category.account, `${bill}Owner: ${answer}`);
    const { document, version } = category.rule;
    if (!draft.rules.some((r) => r.document === document)) draft.rules.push({ document, version, result: category.account });
  }
  return draft;
}
