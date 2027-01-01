// Why: the tools that only look.
import { z } from "zod";
import { matchBankLine } from "../../../toolkit/match-bank-line/match.ts";
import type { MatchResult } from "../../../toolkit/match-bank-line/types.ts";
import { type BankLine, type OpenDocument, Period, type Statement } from "../dsor/port.ts";
import { Money, toMinor } from "../money.ts";
import { categoryFor } from "../rules/rules.ts";
import { answerFromBooks, Answer, inWords, Question } from "../books.ts";
import { SENT } from "../sent.ts";
import { type QuestionView, thatFit } from "../screens/view.ts";
import { dashboardInWords, fill, tooMany } from "../dashboard.ts";
import { Dashboard, Layout } from "../screens/layout.ts";
import { MEANING } from "./meaning.ts";
import { refused, tool, type ToolContext } from "./tool.ts";

const BankLineOut = z.object({ bankId: z.string(), date: z.string(), money: Money, direction: z.enum(["in", "out"]), reference: z.string(), isReversal: z.boolean(), account: z.string().optional().describe("Which of the shop's bank accounts, if it has more than one") });
const withoutParts = (s: Statement | null) => s && { opening: s.opening, closing: s.closing, currency: s.currency, closed: s.closed };
const annotations = { readOnlyHint: true, destructiveHint: false };

const Passage = z.object({ source: z.string(), document: z.string(), version: z.string().nullable(), lines: z.string(), heading: z.string(), quote: z.string(), closeness: z.number().nullable() });

export const searchDocuments = tool({
  name: "search_documents",
  title: "Search the shop's documents",
  description: "Find what the shop's own documents, such as its expense policy, and our accountant's approved rules say about a question. Use it when the answer depends on this shop's own papers, rules or the accountant's decisions. Don't use it for what a word means in general, which you can explain yourself, or for what tax law asks of a shop, which is for the accountant to say. Each passage comes with its document and lines, to be quoted. Not for amounts, payments or how far a close is: use ask_books, list_transactions or get_close_status.",
  input: z.strictObject({ question: z.string().trim().min(3).max(500).describe("The question in full, as the person asked it. Asked in another language than English, such as Roman Urdu? If nothing fits, search once more with the same question in English") }),
  output: z.object({ answered: z.boolean(), passages: z.array(Passage) }),
  annotations,
  async run({ question }, t) {
    const { found, by } = await t.search(question);
    const partly = by === "words only" ? " Only the words could be compared this time, so something said in other words may have been missed." : "";
    if (!found.length) return { text: `The documents don't answer this. Say exactly that, don't answer from your own knowledge, and offer to ask the accountant.${partly}`, data: { answered: false, passages: [] } };
    const both = new Set(found.map((f) => f.source)).size === 2;
    return {
      text: `Passages that may answer it: ${found.length}. Quote only what they say, and name the document and lines${found.some((f) => f.version) ? ", and the version of a rule" : ""}. If they don't really answer it, say that the documents don't.${both ? " The shop's own document and our accountant's rule both speak about this. If they disagree, don't choose: say so, and send the person to the accountant." : ""}${partly}`,
      data: { answered: true, passages: found },
    };
  },
});

export const listTransactions = tool({
  name: "list_transactions",
  title: "List bank lines",
  description: "List every bank line of one month, one by one, with its ID, date, amount and reference. Use it to look up a payment. Not for totals: use ask_books. Not for what is unclear: use list_exceptions.",
  input: z.strictObject({ period: Period }),
  output: z.object({ period: Period, statement: z.object({ opening: z.string(), closing: z.string(), currency: z.string(), closed: z.boolean() }).nullable(), lines: z.array(BankLineOut) }),
  annotations,
  async run({ period }, t) {
    const out = await t.door.read(t.caller, "list_transactions", async (books) => ({ lines: await books.listTransactions(t.caller, period), statement: withoutParts(await books.statement(t.caller, period)) }));
    if (out.status !== "OK") return refused(out.code, out.reason);
    const data = { period, ...out.value };
    if (!data.statement) return { data, text: `There is no bank statement for ${period}. That isn't the same as no payments.` };
    return { data, text: `Bank lines in ${period}: ${data.lines.length}.` };
  },
});

const minor = (amount: string) => Number(toMinor(amount));

/** Matches every line in code. A document that two lines could settle goes to a person for both. */
export function matchAll(lines: BankLine[], documents: OpenDocument[]): Map<string, MatchResult> {
  const open = documents.map((d) => ({ id: d.id, number: d.number, kind: d.kind, openMinor: minor(d.open.amount), currency: d.open.currency, expectedDate: d.expectedDate }));
  const results = new Map(lines.map((l) => [l.bankId, matchBankLine({ date: l.date, amountMinor: minor(l.money.amount), currency: l.money.currency, direction: l.direction, reference: l.reference, isReversal: l.isReversal }, open)]));
  const claims = [...results.values()].flatMap((r) => (r.kind === "match" ? r.documentId : []));
  for (const [id, r] of results) {
    if (r.kind === "match" && claims.filter((c) => c === r.documentId).length > 1) results.set(id, { kind: "ambiguous", documentIds: [r.documentId] });
  }
  return results;
}

function whyUnclear(r: Exclude<MatchResult, { kind: "match" }>, number: (id: string) => string): string {
  if (r.kind === "ambiguous") return `more than one line or document fits: ${r.documentIds.map(number).join(", ")}`;
  return `${r.reason}${r.nearMissIds.length ? `, closest: ${r.nearMissIds.map(number).join(", ")}` : ""}`;
}

export const matchLines = tool({
  name: "match_lines",
  title: "Match bank lines to documents",
  description: "Match one month's bank lines to open invoices and bills, in code. It only suggests. Never choose for the owner where it says a person is needed.",
  input: z.strictObject({ period: Period }),
  annotations,
  async run({ period }, t) {
    const out = await t.door.read(t.caller, "match_lines", async (books) => ({ lines: await books.listTransactions(t.caller, period), documents: await books.listOpenDocuments(t.caller) }));
    if (out.status !== "OK") return refused(out.code, out.reason);
    const { lines, documents } = out.value;
    const number = (id: string) => documents.find((d) => d.id === id)?.number ?? id;
    const matches = [...matchAll(lines, documents)].map(([id, r]) => (r.kind === "match" ? `${id}: matches ${number(r.documentId)}, by ${r.basis}` : `${id}: needs a person, ${whyUnclear(r, number)}`));
    return matches.length ? { text: `Bank lines compared in ${period}: ${matches.length}.`, data: { matches } } : { text: `No bank lines for ${period}.` };
  },
});

export const suggestCategory = tool({
  name: "suggest_category",
  title: "Suggest a category",
  description: "Suggest the account for a cost, from the accountant's approved rules only. Describe what was bought, not the shop's name.",
  input: z.strictObject({ what: z.string().min(1).max(300) }),
  annotations,
  async run({ what }, t) {
    const out = await t.door.read(t.caller, "suggest_category", async () => categoryFor(t.rules, what));
    if (out.status !== "OK") return refused(out.code, out.reason);
    if (!out.value) return { text: "No approved rule covers this. It needs a person. Don't guess." };
    const { account, rule } = out.value;
    return { text: `Suggested account: ${account}. Rule: ${rule.document}, version ${rule.version}.` };
  },
});

const today = (t: ToolContext) => new Date(t.now()).toISOString().slice(0, 10);
const currencyOf = async (t: ToolContext) => (await t.db.tx(t.caller.companyId, (q) => q<{ currency: string }>("SELECT currency FROM companies")))[0]!.currency;

export const askBooks = tool({
  name: "ask_books",
  title: "Ask about money",
  description: "Answer one question about money in a sentence, from this shop's books, for one month: one total, what one thing such as flour cost, which single supplier or category was the biggest, or whether it was more than in another month. When the answer is a list or a breakdown, or they want money in, money out and what is left together, use show_dashboard by itself instead, also if they don't say \"show\". The totals are exact. Repeat them as they are, never add up or estimate yourself, and tell the person the date, whether the month is closed, and each gap. A null total means not known, not zero.",
  input: Question,
  output: Answer,
  annotations,
  async run(question, t) {
    const [role, currency] = [await t.door.role(t.caller, t.caller.memberId), await currencyOf(t)];
    const out = await t.door.read(t.caller, "ask_books", (ledger) => answerFromBooks(question, { ledger, caller: t.caller, role: role ?? "viewer", currency, today: today(t) }));
    if (out.status !== "OK") return refused(out.code, out.reason);
    return { text: inWords(out.value, question), data: out.value };
  },
});

type Asked = { question_id: string; subject: string; question: string; status: string };
const questionsAbout = (t: ToolContext, subjects: string[]) =>
  t.db.tx(t.caller.companyId, (q) => q<Asked>("SELECT question_id, subject, question, status FROM questions WHERE subject = ANY($1)", [subjects]));

export const getCloseStatus = tool({
  name: "get_close_status",
  title: "How far is the month?",
  description: "Say how far the close of one month is, and what it waits for. Use it for a question about that alone, like 'is October done?' or 'what is still open?'. Asked for the open questions or the money as well, use show_dashboard by itself. It gives numbers only: for the open questions use list_open_questions, for unclear payments use list_exceptions.",
  input: z.strictObject({ period: Period }),
  output: z.object({ period: Period, status: z.string(), closed: z.boolean(), openQuestions: z.int(), unbookedLines: z.int().nullable().describe("null: there is no bank statement"), waitsForAccountantUntil: z.string().nullable() }),
  annotations,
  async run({ period }, t) {
    const out = await t.door.read(t.caller, "get_close_status", async (books) => ({ lines: await books.listTransactions(t.caller, period), entries: await books.listEntries(t.caller, period), statement: await books.statement(t.caller, period) }));
    if (out.status !== "OK") return refused(out.code, out.reason);
    const { lines, entries, statement } = out.value;
    const asked = await questionsAbout(t, lines.map((l) => l.bankId));
    const [matter, proposal] = await t.db.tx(t.caller.companyId, async (q) => [
      (await q<{ status: string }>("SELECT status FROM matters WHERE matter_id = $1", [period]))[0],
      (await q<{ expires_at: Date }>("SELECT expires_at FROM proposals WHERE operation = 'close_month' AND period = $1 AND status = 'PENDING'", [period]))[0],
    ] as const);
    const booked = new Set(entries.map((e) => e.bankId));
    const data = {
      period, status: matter?.status ?? "not_started", closed: statement?.closed === true, openQuestions: asked.filter((a) => a.status === "waiting").length,
      unbookedLines: statement ? lines.filter((l) => !booked.has(l.bankId)).length : null, waitsForAccountantUntil: proposal?.expires_at.toISOString() ?? null,
    };
    const status = data.closed ? "closed" : data.status;
    return { data, text: `${period}: ${MEANING[status] ?? status}. Open questions: ${data.openQuestions}. ${statement ? `Bank lines not booked yet: ${data.unbookedLines}.` : "There is no bank statement for it yet."}` };
  },
});

const Draft = z.object({ choice: z.enum(["suggestion", "change", "unknown"]), text: z.string().nullable() });
const QuestionOut = z.object({
  id: z.string(), about: z.string().describe("The bank line or receipt it is about"), question: z.string(),
  date: z.string().nullable(), amount: z.string().nullable(), currency: z.string().nullable(), reference: z.string().nullable(),
  billWanted: z.boolean().describe("Money went out, so ask for its bill first: send_bill. If there is none, ask what it was for"),
  suggestion: z.object({ answer: z.string(), why: z.string() }).nullable().describe("What the owner said before about the same bank text. Only the owner can say that it is right this time"),
  draft: Draft.nullable().describe("What this person chose on the screen and hasn't sent. It isn't an answer"),
});
type AskedRow = Omit<QuestionView, "suggestion" | "draft"> & { said: string | null; said_on: string | null };

/** What the screen sends for "I don't know". It never comes back as a suggestion. */
const UNKNOWN = "I don't know";
// A suggestion only if every earlier answer about the same bank text, in the same direction, was the same.
const WAITING = `
  SELECT q.question_id AS id, q.subject AS about, q.question, to_char(l.date, 'YYYY-MM-DD') AS date, l.amount::text AS amount, l.currency, l.reference, COALESCE(l.direction = 'out', false) AS "billWanted", s.said, s.said_on
  FROM questions q
  LEFT JOIN bank_lines l ON l.bank_id = q.subject
  LEFT JOIN LATERAL (
    SELECT min(a.answer) AS said, to_char(max(b.date), 'YYYY-MM-DD') AS said_on
    FROM questions a JOIN bank_lines b ON b.bank_id = a.subject
    WHERE a.status = 'answered' AND a.answer <> ALL($1) AND b.reference = l.reference AND b.direction = l.direction AND b.bank_id <> l.bank_id
    HAVING count(DISTINCT a.answer) = 1) s ON true
  WHERE q.status = 'waiting' ORDER BY l.date, q.subject`;

export const listOpenQuestions = tool({
  name: "list_open_questions",
  title: "Questions for the owner",
  description: "List the questions that wait for the owner's answer, with their IDs, on a screen where the owner answers them. In a chat without screens, show them to the owner, then send each answer with answer_question, or get a link for the bill's photo with send_bill. A suggestion or a draft isn't an answer: never send one unless the owner says so. For payments nobody has been asked about, use list_exceptions.",
  input: z.strictObject({}),
  output: z.object({ readAt: z.string(), mayAnswer: z.boolean(), more: z.int().describe("Questions that didn't fit here"), questions: z.array(QuestionOut) }),
  annotations,
  screen: "review",
  async run(_, t) {
    const out = await t.door.read(t.caller, "list_open_questions", () => t.db.tx(t.caller.companyId, (q) => q<AskedRow>(WAITING, [[UNKNOWN, SENT]])));
    if (out.status !== "OK") return refused(out.code, out.reason);
    const [drafts, role] = [out.value.length ? await t.drafts.load() : {}, await t.door.role(t.caller, t.caller.memberId)];
    const all: QuestionView[] = out.value.map(({ said, said_on, ...q }) => ({ ...q, suggestion: said === null ? null : { answer: said, why: `The owner said this about the same bank text on ${said_on}` }, draft: drafts[q.id] ?? null }));
    const frame = { readAt: new Date(t.now()).toISOString(), mayAnswer: role === "owner" };
    const questions = thatFit(all, frame);
    const more = all.length - questions.length;
    return {
      data: { ...frame, more, questions },
      text: all.length ? `Questions waiting for the owner: ${all.length}.${more ? ` Here are the first ${questions.length}.` : ""} The owner answers on the screen, or tells you each answer to send with answer_question and its ID.` : "No question waits for the owner.",
    };
  },
});

export const listExceptions = tool({
  name: "list_exceptions",
  title: "Unclear payments",
  description: "List the bank lines of one month that fit no invoice or bill, or more than one, with the reason, and whether the owner was asked. Use it for 'which payments are unclear?'. If the person names no month, use the last full month and say which one. For all bank lines use list_transactions.",
  input: z.strictObject({ period: Period }),
  output: z.object({ period: Period, exceptions: z.array(BankLineOut.extend({ why: z.string(), asked: z.enum(["no", "waiting", "answered", "open"]) })).nullable().describe("null: there is no bank statement, so it isn't known. That isn't the same as none") }),
  annotations,
  async run({ period }, t) {
    const out = await t.door.read(t.caller, "list_exceptions", async (books) => ({ lines: await books.listTransactions(t.caller, period), entries: await books.listEntries(t.caller, period), documents: await books.listOpenDocuments(t.caller), statement: await books.statement(t.caller, period) }));
    if (out.status !== "OK") return refused(out.code, out.reason);
    const { lines, entries, documents, statement } = out.value;
    if (!statement && !lines.length) return { data: { period, exceptions: null }, text: `There is no bank statement for ${period}, so I can't say. That isn't the same as nothing being unclear. Another month may have one.` };
    const booked = new Set(entries.map((e) => e.bankId));
    const left = lines.filter((l) => !booked.has(l.bankId));
    const [results, asked] = [matchAll(left, documents), await questionsAbout(t, left.map((l) => l.bankId))];
    const exceptions = left.flatMap((l) => {
      const r = results.get(l.bankId)!;
      return r.kind === "match" ? [] : [{ ...l, why: whyUnclear(r, (id) => documents.find((d) => d.id === id)?.number ?? id), asked: asked.find((a) => a.subject === l.bankId)?.status ?? "no" }];
    });
    return { data: { period, exceptions }, text: statement ? `Bank lines in ${period} that need a person: ${exceptions.length}, of ${lines.length}.` : `There is no bank statement for ${period}, so I can't say.` };
  },
});

export const showDashboard = tool({
  name: "show_dashboard",
  title: "Show an overview",
  description: "Show a screen for any question whose answer is more than one number: a ranking or a breakdown of costs or income by supplier or category, how something changes over months, which months are done, or what waits for this person. When they ask for several things at once, such as how far the month is and which bills are missing, show them together here and don't call a tool for each. You choose one to four parts and what each shows. The server fills in every value, so never put an amount or a name in the input. Not for one simple fact: use ask_books or get_close_status. Not for answering questions or signing: use list_open_questions or review_close.",
  input: Layout,
  output: Dashboard,
  annotations,
  screen: "review",
  async run(layout, t) {
    if (tooMany(layout.parts)) {
      const why = "The parts look at more than 24 months together";
      await t.door.refuse(t.caller, "show_dashboard", "INVALID_INPUT", why);
      return refused("INVALID_INPUT", why);
    }
    const data = await fill(layout, t);
    return { data, text: dashboardInWords(data), ...(data.parts.every((p) => p.part === "not_shown") && { isError: true }) };
  },
});
