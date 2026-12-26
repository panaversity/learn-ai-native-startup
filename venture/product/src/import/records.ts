// Why: reads the files a shop exports from its bank and its old system. It never guesses: what can be read in two ways
// is refused, with the line it is on, so that a person corrects the file.
import type { Records } from "../dsor/operations.ts";
import { PERIOD } from "../dsor/port.ts";
import { fromMinor, toMinor } from "../money.ts";

export type Files = { bank?: string | undefined; accounts?: string | undefined; documents?: string | undefined };
type Month = { period: string; opening: string; closing: string; currency: string };
type Row = { line: number; cell(name: string): string };

class Problem extends Error {}
const SHOWN = 12;

/** Lines of cells, separated by commas, with quotes around a cell that holds a comma. */
function cells(text: string): { line: number; cells: string[] }[] {
  const rows: { line: number; cells: string[] }[] = [];
  let [row, cell, quoted, line, began] = [[] as string[], "", false, 1, 1];
  const endRow = () => {
    row.push(cell);
    if (row.some((c) => c.trim())) rows.push({ line: began, cells: row });
    [row, cell] = [[], ""];
  };
  const s = text.replace(/^\ufeff/, "").replaceAll("\r\n", "\n");
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i]!;
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { endRow(); began = line + 1; }
    else cell += c;
    if (c === "\n") line += 1;
  }
  if (quoted) throw new Problem("a quote is opened and never closed");
  endRow();
  return rows;
}

function table(text: string, needs: string[], also: string[]): Row[] {
  const [head, ...rest] = cells(text);
  const names = head?.cells.map((c) => c.trim().toLowerCase()) ?? [];
  if (names.length === 1 && names[0]!.includes(";")) throw new Problem("save the file with commas between the columns, not semicolons");
  const missing = needs.filter((n) => !names.includes(n));
  if (missing.length) throw new Problem(`the first line must name the columns. Missing: ${missing.join(", ")}`);
  const twice = [...needs, ...also].find((n) => names.filter((x) => x === n).length > 1);
  if (twice) throw new Problem(`the column "${twice}" is there twice`);
  return rest.map((r) => ({ line: r.line, cell: (name) => r.cells[names.indexOf(name)]?.trim() ?? "" }));
}

function day(text: string): string {
  const exact = /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text);
  if (!exact) throw new Problem("write the date as year-month-day, like 2026-11-03");
  return text;
}
/** 80, 80.5 and 80.50 are one amount: spreadsheets drop zeros at the end. */
function money(text: string): string {
  const m = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(text);
  if (!m || !/[1-9]/.test(text)) throw new Problem("write the amount with a point and nothing else, like 1250.00");
  return `${m[1]}.${(m[2] ?? "").padEnd(2, "0")}`;
}
const balance = (text: string) => { const t = text.trim(); return /^-?0+(\.0{1,2})?$/.test(t) ? "0.00" : t.startsWith("-") ? `-${money(t.slice(1))}` : money(t); };
const oneOf = <T extends string>(text: string, all: readonly T[], what: string): T => {
  const found = all.find((a) => a === text.toLowerCase());
  if (!found) throw new Problem(`${what} must be one of: ${all.join(", ")}`);
  return found;
};
const words = (text: string, most: number, what: string) => {
  if (!text || text.length > most) throw new Problem(`${what} must have between 1 and ${most} letters`);
  return text;
};
const yes = (text: string, what: string) => oneOf(text || "no", ["yes", "no"], what) === "yes";

export const TEMPLATES = {
  bank: "date,description,money in,money out\n2026-11-03,INV-7 cafe,250.00,\n2026-11-09,North Mill,,80.50",
  accounts: "code,name,kind,private\nsales,Sales,income,no\nflour,Flour,expense,no\nwages,Wages,expense,yes",
  documents: "number,kind,amount,expected date,account\nINV-7,invoice,250.00,2026-11-05,sales\nB-31,bill,80.50,2026-11-10,flour",
};

/** `known` holds the codes the shop has already. The fingerprints of the files are added by the caller. */
export function readRecords(files: Files, month: Month, known: string[] = ["owner", "unsorted"]): { records: Omit<Records, "files"> } | { problems: string[] } {
  const problems: string[] = [];
  const attempt = <T>(where: string, work: () => T): T | undefined => {
    try { return work(); } catch (error) {
      if (!(error instanceof Problem)) throw error;
      problems.push(`${where}: ${error.message}`);
      return undefined;
    }
  };
  const each = <T>(name: string, text: string | undefined, needs: string[], also: string[], read: (r: Row) => T): T[] =>
    text === undefined ? [] : (attempt(name, () => table(text, needs, also)) ?? []).flatMap((r) => { const out = attempt(`${name}, line ${r.line}`, () => read(r)); return out === undefined ? [] : [out]; });

  const { currency } = month;
  if (!PERIOD.test(month.period)) problems.push("month: write it as year-month, like 2026-11");
  if (!files.bank && !files.accounts && !files.documents) problems.push("there is no file");

  const codes = new Set(known);
  const accounts = each("accounts", files.accounts, ["code", "name", "kind"], ["private"], (r) => {
    const code = r.cell("code").toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(code)) throw new Problem("a code has only letters, numbers and dashes, and at most 40 of them");
    if (codes.has(code)) throw new Problem(`the account "${code}" is there already`);
    const kind = oneOf(r.cell("kind"), ["income", "expense", "other"], "the kind");
    codes.add(code);
    return { code, name: words(r.cell("name"), 100, "the name"), kind, ownerOnly: yes(r.cell("private"), "private") };
  });

  const papers = new Set<string>();
  const documents = each("papers", files.documents, ["number", "kind", "amount", "expected date"], ["account"], (r) => {
    const kind = oneOf(r.cell("kind").replaceAll(" ", "_"), ["invoice", "bill", "customer_credit", "supplier_credit"], "the kind");
    const paper = { number: words(r.cell("number"), 100, "the number"), kind, open: { amount: money(r.cell("amount")), currency }, expectedDate: day(r.cell("expected date")), account: r.cell("account").toLowerCase() || "unsorted" };
    if (!codes.has(paper.account)) throw new Problem(`there is no account "${paper.account.slice(0, 40)}". Add it to the accounts file`);
    const id = `${kind}-${paper.number}-${paper.expectedDate}-${paper.open.amount}`; // two suppliers can use one number
    if (papers.has(id)) throw new Problem("this paper is there twice");
    papers.add(id);
    return { id, ...paper };
  });

  const alike = new Map<string, number>();
  const lines = each("bank", files.bank, ["date", "description", "money in", "money out"], ["reversal"], (r) => {
    const date = day(r.cell("date"));
    if (!date.startsWith(month.period)) throw new Problem(`the date isn't in ${month.period}`);
    const [into, out] = [r.cell("money in"), r.cell("money out")];
    if (!into === !out) throw new Problem("write the amount in one of the two: money in, or money out");
    const direction = into ? "in" as const : "out" as const;
    const amount = money(into || out);
    // Banks' files seldom hold an ID. The first and the second of two equal payments get different ones.
    const same = `${date}-${direction}-${amount}`;
    const nth = (alike.get(same) ?? 0) + 1;
    alike.set(same, nth);
    return { bankId: `file-${same}-${nth}`, date, money: { amount, currency }, direction, reference: words(r.cell("description"), 500, "the description"), isReversal: yes(r.cell("reversal"), "reversal") };
  });

  let statement: Records["statement"] = null;
  if (files.bank !== undefined) {
    const opening = attempt("opening balance", () => balance(month.opening));
    const closing = attempt("closing balance", () => balance(month.closing));
    if (opening && closing && !problems.length) {
      statement = { opening, closing };
      const end = lines.reduce((sum, l) => sum + (l.direction === "in" ? 1n : -1n) * toMinor(l.money.amount), toMinor(opening));
      if (end !== toMinor(closing)) problems.push(`bank: the lines lead from ${opening} to ${fromMinor(end)}, and not to ${closing}. The difference is ${fromMinor(toMinor(closing) - end)} ${currency}, so a line is missing, twice or wrong`);
    }
  }
  if (problems.length) return { problems: problems.length > SHOWN ? [...problems.slice(0, SHOWN), `and ${problems.length - SHOWN} more`] : problems };
  return { records: { period: month.period, statement, lines, accounts, documents } };
}
