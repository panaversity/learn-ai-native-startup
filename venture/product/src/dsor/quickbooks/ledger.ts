// Why: a shop's books that stay in QuickBooks Online, behind the same port as our own. Their records are the truth and
// are read each time. We keep only what they don't have: the bank's lines, receipts, and what was used once.
import type { Db } from "../../db.ts";
import { hex } from "../../crypto.ts";
import { fromMinor, toMinor } from "../../money.ts";
import { NativeNeonLedger } from "../native-neon.ts";
import { type Account, type BankLine, type BookedEntry, type Caller, type Entry, type Imported, type LedgerPort, type OpenDocument, type Receipt, Refused } from "../port.ts";
import { QuickBooks, quoted, SaidNo } from "./client.ts";

/** What QuickBooks can't do for us, declared as a DSoR connector does. docs/quickbooks.md says what follows from each. */
export const CONNECTOR = {
  idempotencyKey: true, // `requestid`. We don't know for how long they remember it, so it is never our only guard
  outcomeLookup: true, // by our own number on the journal entry
  gaps: {
    bank_lines: "Their API doesn't give the bank's own lines. They come from the bank feed or a file, and stay with us",
    import_accounts_and_documents: "Accounts, invoices and bills are made in QuickBooks",
    close_period: "We close the month on our side. The accountant sets the closing date in QuickBooks",
    settle_documents: "Our entry puts the money on the customer's or supplier's account. The accountant matches it to the invoice there",
    one_date: "One posting is one journal entry with one date. Each line's own day is in its text",
  },
} as const;

type Ref = { value: string; name?: string };
type TheirAccount = { Id: string; Name: string; FullyQualifiedName?: string; AccountType: string; AccountSubType?: string };
type Line = { Amount: number; Description?: string; DetailType: string; JournalEntryLineDetail?: { PostingType: "Debit" | "Credit"; AccountRef: Ref } };
type Journal = { Id: string; DocNumber?: string; TxnDate: string; PrivateNote?: string; CurrencyRef?: Ref; Line: Line[] };
type Paper = { Id: string; DocNumber?: string; TxnDate: string; DueDate?: string; Balance: number; CurrencyRef?: Ref; CustomerRef?: Ref; VendorRef?: Ref; APAccountRef?: Ref };
type Mark = { n: number; date: string; bankId?: string; documentId?: string; undoes?: string; supplier?: string };

const PAPERS = [["Invoice", "invoice"], ["Bill", "bill"], ["CreditMemo", "customer_credit"], ["VendorCredit", "supplier_credit"]] as const;
const MARK = " #closebook ";
/** Their amounts are numbers with two places. Written out at two places, no cent is lost below 90 trillion. */
const amountOf = (n: number): string => { if (!Number.isFinite(n) || Math.abs(n) > 1e12) throw new Error("An amount we can't read exactly"); return n.toFixed(2); };
const kindOf = (a: TheirAccount): Account["kind"] =>
  a.AccountType === "Bank" ? (a.AccountSubType === "CashOnHand" ? "cash" : "bank") : /Income/.test(a.AccountType) ? "income" : /Expense|Cost of Goods/.test(a.AccountType) ? "expense" : a.AccountType === "Equity" ? "owner" : "other";
const lastDay = (period: string) => { const [y, m] = period.split("-").map(Number) as [number, number]; return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };

export class QuickBooksLedger implements LedgerPort {
  private readonly ours: NativeNeonLedger;
  private readonly qb: QuickBooks;
  constructor(private readonly db: Db, env: Env) { this.ours = new NativeNeonLedger(db); this.qb = new QuickBooks(env); }

  // What stays with us -----------------------------------------------------------------------------------------
  listTransactions(caller: Caller, period: string) { return this.ours.listTransactions(caller, period); }
  addBankLines(caller: Caller, period: string, lines: BankLine[]) { return this.ours.addBankLines(caller, period, lines); }
  statement(caller: Caller, period: string) { return this.ours.statement(caller, period); }
  findReceipt(caller: Caller, receipt: Receipt) { return this.ours.findReceipt(caller, receipt); }
  closePeriod(caller: Caller, period: string) { return this.ours.closePeriod(caller, period); }
  async importRecords(caller: Caller, period: string, records: Imported, key: string) {
    if (records.accounts.length || records.documents.length) throw new Refused("NOT_ACCEPTED", "Accounts, invoices and bills are made in QuickBooks. Bring only the bank's month here");
    await this.ours.importRecords(caller, period, records, key);
  }

  // What is read from them, each time --------------------------------------------------------------------------
  async listAccounts(caller: Caller): Promise<Account[]> {
    return (await this.theirAccounts(caller)).map((a) => ({ code: a.Id, name: a.FullyQualifiedName ?? a.Name, kind: kindOf(a), ...(/Payroll|Officer/i.test(a.AccountSubType ?? "") && { ownerOnly: true }) }));
  }
  private theirAccounts(caller: Caller) { return this.qb.all<TheirAccount>(caller, "Account", "Active = true"); }

  async listOpenDocuments(caller: Caller): Promise<OpenDocument[]> {
    const [accounts, papers, currency, used] = await Promise.all([this.theirAccounts(caller), Promise.all(PAPERS.map(([entity]) => this.qb.all<Paper>(caller, entity, "Balance > '0'"))), this.currency(caller), this.used(caller, "document")]);
    const usual = (type: string) => accounts.find((a) => a.AccountType === type)?.Id ?? "";
    return papers.flatMap((rows, i) => rows.map((p): OpenDocument => {
      const kind = PAPERS[i]![1];
      const account = kind === "invoice" || kind === "customer_credit" ? usual("Accounts Receivable") : (p.APAccountRef?.value ?? usual("Accounts Payable"));
      return { id: p.Id, number: p.DocNumber ?? "", kind, open: { amount: amountOf(p.Balance), currency: p.CurrencyRef?.value ?? currency }, expectedDate: p.DueDate ?? p.TxnDate, account };
    })).filter((d) => !used.has(d.id)).sort((a, b) => (a.id < b.id ? -1 : 1));
  }

  async listEntries(caller: Caller, period: string): Promise<Entry[]> {
    return (await this.listBooked(caller, period)).map(({ id: _, supplier: __, ...entry }) => entry);
  }

  /** Ours word for word, and all others in the month from their journal, whoever made them. */
  async listBooked(caller: Caller, period: string): Promise<BookedEntry[]> {
    const [from, to] = [`${period}-01`, lastDay(period)];
    const [journals, others, currency] = await Promise.all([
      this.qb.all<Journal>(caller, "JournalEntry", `TxnDate >= '${from}' and TxnDate <= '${to}'`),
      this.qb.report(caller, "JournalReport", { start_date: from, end_date: to, accounting_method: "Accrual", columns: "tx_date,txn_type,doc_num,name,memo,account_name,debt_amt,credit_amt" }),
      this.currency(caller),
    ]);
    const read = journals.sort((a, b) => Number(a.Id) - Number(b.Id)).map((j) => ({ id: j.Id, entries: ourEntries(j, currency) }));
    const ours = new Set(read.filter((r) => r.entries).map((r) => r.id));
    const byName = new Map((await this.qb.all<TheirAccount>(caller, "Account", "Active in (true, false)")).map((a) => [a.FullyQualifiedName ?? a.Name, a.Id]));
    return [...read.flatMap((r) => r.entries ?? []), ...theirEntries(others, currency, byName).filter((t) => !ours.has(t.txn)).map(({ txn: _, ...e }) => e)];
  }

  // The one thing we write there -------------------------------------------------------------------------------
  async postEntries(caller: Caller, period: string, entries: Entry[], key: string, receipt?: Receipt): Promise<void> {
    if (await this.wasPosted(caller, key)) return;
    const papers = await this.recheck(caller, period, entries);
    await this.claim(caller, period, entries, key, receipt);
    const line = (e: Entry, n: number, side: "Debit" | "Credit") => {
      const mark: Mark = { n, date: e.date, ...(e.bankId && { bankId: e.bankId }), ...(e.documentId && { documentId: e.documentId }), ...(e.undoes && { undoes: e.undoes }), ...(receipt && { supplier: receipt.supplier }) };
      const paper = e.documentId ? papers.get(e.documentId) : undefined;
      const account = side === "Debit" ? e.debit : e.credit;
      const party = paper && account === paper.account ? { Entity: { Type: paper.who, EntityRef: { value: paper.ref } } } : {};
      return { DetailType: "JournalEntryLineDetail", Amount: Number(e.money.amount), Description: `${e.description}${MARK}${JSON.stringify(mark)}`, JournalEntryLineDetail: { PostingType: side, AccountRef: { value: account }, ...party } };
    };
    const day = entries.map((e) => e.date).filter((d) => d.startsWith(period)).sort().at(-1) ?? lastDay(period);
    const body = { DocNumber: await numberOf(key), TxnDate: day, PrivateNote: `CloseBook ${key}`, Line: entries.flatMap((e, n) => [line(e, n, "Debit"), line(e, n, "Credit")]) };
    try {
      await this.qb.create(caller, "JournalEntry", body, (await hash(key)).slice(0, 40));
    } catch (error) {
      if (!(error instanceof SaidNo)) throw error; // it may be there: the claims stay, and the door looks it up by its key
      await this.db.tx(caller.companyId, (q) => q("SELECT release_outside($1)", [key]));
      throw new Refused("NOT_ACCEPTED", "QuickBooks didn't accept this entry. Nothing was posted");
    }
  }

  async wasPosted(caller: Caller, key: string): Promise<boolean> {
    const [here] = await this.db.tx(caller.companyId, (q) => q<{ outside: boolean }>("SELECT EXISTS (SELECT 1 FROM outside_claims WHERE kind = 'posting' AND value = $1) AS outside FROM postings WHERE idempotency_key = $1", [key]));
    if (!here) return false; // we claim before we send, so it was never sent
    if (!here.outside) return true; // a month we brought in ourselves
    return (await this.qb.all<Journal>(caller, "JournalEntry", `DocNumber = ${quoted(await numberOf(key))}`)).some((j) => j.PrivateNote === `CloseBook ${key}`);
  }

  /** Read just before we write: the accountant may have changed something there. */
  private async recheck(caller: Caller, period: string, entries: Entry[]) {
    const [accounts, [prefs]] = await Promise.all([this.theirAccounts(caller), this.qb.all<{ AccountingInfoPrefs?: { BookCloseDate?: string } }>(caller, "Preferences")]);
    const known = new Set(accounts.map((a) => a.Id));
    if (entries.some((e) => !known.has(e.debit) || !known.has(e.credit))) throw new Refused("UNKNOWN_ACCOUNT", "An account in this posting isn't in QuickBooks, or is no longer active");
    const closed = prefs?.AccountingInfoPrefs?.BookCloseDate;
    if (closed && closed >= `${period}-01`) throw new Refused("PERIOD_CLOSED", `QuickBooks is closed up to ${closed}`);
    const papers = new Map<string, { account: string; who: "Customer" | "Vendor"; ref: string }>();
    const wanted = entries.flatMap((e) => e.documentId ?? []);
    if (!wanted.length) return papers;
    const open = new Map((await this.listOpenDocuments(caller)).map((d) => [d.id, d]));
    const parties = (await Promise.all(PAPERS.map(([entity]) => this.qb.all<Paper>(caller, entity, `Id in (${wanted.map(quoted).join(", ")})`)))).flat();
    for (const e of entries) {
      if (!e.documentId) continue;
      const [doc, p] = [open.get(e.documentId), parties.find((x) => x.Id === e.documentId)];
      if (!doc || !p) throw new Refused("ALREADY_BOOKED", "An invoice or bill in this posting is no longer open");
      papers.set(e.documentId, { account: doc.account, who: p.CustomerRef ? "Customer" : "Vendor", ref: (p.CustomerRef ?? p.VendorRef)?.value ?? "" });
    }
    return papers;
  }

  /** Here first, in one transaction, so that two postings can't both use one bank line, document or receipt. */
  private async claim(caller: Caller, period: string, entries: Entry[], key: string, receipt?: Receipt): Promise<void> {
    const once = entries.flatMap((e) => (["bankId", "documentId", "undoes"] as const).flatMap((f) => (e[f] ? [{ kind: f === "bankId" ? "bank" : f === "documentId" ? "document" : "undoes", value: e[f] }] : [])));
    try {
      await this.db.tx(caller.companyId, async (q) => {
        const claimed = await q("INSERT INTO postings (company_id, idempotency_key, period) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING 1", [caller.companyId, key, period]);
        if (!claimed.length) return; // the same posting, twice at once: they know it by its request ID
        const [month] = await q<{ closed: boolean }>("SELECT closed_at IS NOT NULL AS closed FROM statements WHERE period = $1 FOR UPDATE", [period]);
        if (month?.closed) throw new Refused("PERIOD_CLOSED", `${period} is closed`);
        await q("INSERT INTO outside_claims SELECT $1, kind, value, $2 FROM jsonb_to_recordset($3) AS t(kind text, value text)", [caller.companyId, key, JSON.stringify([{ kind: "posting", value: key }, ...once])]);
        if (receipt) await q("INSERT INTO receipts VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)", [caller.companyId, key, receipt.sha256, receipt.supplier, receipt.date, receipt.money.amount, receipt.tax ?? null, receipt.money.currency, receipt.repeatApproved ?? false]);
      });
    } catch (error) {
      const constraint = (error as { constraint?: string }).constraint ?? "";
      if (constraint === "outside_claims_pkey") throw new Refused("ALREADY_BOOKED", "A bank line, document or undone entry in this posting is already booked");
      if (/^receipt_(file|details)_once$/.test(constraint)) throw new Refused("DUPLICATE_RECEIPT", "This receipt was recorded a moment ago");
      throw error;
    }
  }
  private used = async (caller: Caller, kind: string) => new Set((await this.db.tx(caller.companyId, (q) => q<{ value: string }>("SELECT value FROM outside_claims WHERE kind = $1", [kind]))).map((r) => r.value));
  private currency = async (caller: Caller) => (await this.db.tx(caller.companyId, (q) => q<{ currency: string }>("SELECT currency FROM companies WHERE company_id = $1", [caller.companyId])))[0]!.currency;
}

const hash = async (text: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
/** Our number on their journal entry. They allow 21 letters. */
const numberOf = async (key: string) => `CB${(await hash(key)).slice(0, 18)}`;

/** Our own journal entry as it was posted, or null if a person changed it since, or it isn't ours. */
function ourEntries(j: Journal, currency: string): BookedEntry[] | null {
  const key = /^CloseBook (.+)$/s.exec(j.PrivateNote ?? "")?.[1];
  if (!key) return null;
  const found = new Map<number, { debit?: string; credit?: string; amount: string; description: string; mark: Mark }>();
  for (const l of j.Line) {
    const at = l.Description?.lastIndexOf(MARK) ?? -1;
    if (at < 0 || !l.JournalEntryLineDetail) return null;
    let mark: Mark;
    try { mark = JSON.parse(l.Description!.slice(at + MARK.length)) as Mark; } catch { return null; }
    const { PostingType, AccountRef } = l.JournalEntryLineDetail;
    const one = found.get(mark.n) ?? { amount: amountOf(l.Amount), description: l.Description!.slice(0, at), mark };
    if (one.amount !== amountOf(l.Amount) || one[PostingType === "Debit" ? "debit" : "credit"]) return null;
    one[PostingType === "Debit" ? "debit" : "credit"] = AccountRef.value;
    found.set(mark.n, one);
  }
  const all = [...found].sort(([a], [b]) => a - b);
  if (!all.every(([, e]) => e.debit && e.credit)) return null;
  return all.map(([n, { debit, credit, amount, description, mark: { n: _, supplier, ...links } }]) => ({ ...links, id: `${key}:${n}`, debit: debit!, credit: credit!, money: { amount, currency: j.CurrencyRef?.value ?? currency }, description, ...(supplier && { supplier }) }));
}

/** Their journal report as pairs of accounts. It stops at anything it doesn't understand: half a month's money is worse than none. */
function theirEntries(report: Record<string, unknown>, currency: string, accounts: Map<string, string>): (BookedEntry & { txn: string })[] {
  type Cell = { value?: string; id?: string };
  type Row = { type?: string; ColData?: Cell[]; Rows?: { Row?: Row[] } };
  const unread = () => new Error("QuickBooks sent a journal we can't read");
  const columns = ((report.Columns as { Column?: { ColType?: string; MetaData?: { Name: string; Value: string }[] }[] } | undefined)?.Column ?? []).map((c) => c.MetaData?.find((m) => m.Name === "ColKey")?.Value ?? c.ColType);
  const flat = (rows: Row[]): Row[] => rows.flatMap((r) => [...(r.ColData && r.type !== "Section" ? [r] : []), ...flat(r.Rows?.Row ?? [])]);
  const rows = flat((report.Rows as { Row?: Row[] } | undefined)?.Row ?? []);
  if (!rows.length) return [];
  const at = Object.fromEntries(["tx_date", "txn_type", "memo", "name", "account_name", "debt_amt", "credit_amt"].map((k) => { const i = columns.indexOf(k); if (i < 0) throw unread(); return [k, i]; })) as Record<string, number>;
  const said: { txn: string; date: string; lines: { account: string; side: "debit" | "credit"; left: bigint; text: string }[] }[] = [];
  for (const { ColData = [] } of rows) {
    const cell = (k: string) => ColData[at[k]!] ?? {};
    const name = cell("account_name").value ?? "";
    if (!name) continue; // a total, or an empty line
    if (/^\d{4}-\d\d-\d\d$/.test(cell("tx_date").value ?? "")) said.push({ txn: cell("txn_type").id ?? "", date: cell("tx_date").value!, lines: [] });
    const [debit, credit] = [cell("debt_amt").value ?? "", cell("credit_amt").value ?? ""];
    const txn = said.at(-1);
    const account = accounts.get(name);
    if (!txn?.txn || !account || !debit === !credit) throw unread();
    const minor = toMinor((debit || credit).replaceAll(",", ""));
    // A negative debit is a credit.
    txn.lines.push({ account, side: (debit !== "") === minor >= 0n ? "debit" : "credit", left: minor < 0n ? -minor : minor, text: [cell("name").value, cell("memo").value].filter(Boolean).join(": ") });
  }
  return said.flatMap(({ txn, date, lines }) => {
    const [debits, credits] = [lines.filter((l) => l.side === "debit"), lines.filter((l) => l.side === "credit")];
    const out: (BookedEntry & { txn: string })[] = [];
    while (debits[0] && credits[0]) {
      const [d, c] = [debits[0], credits[0]];
      const minor = d.left < c.left ? d.left : c.left;
      if (minor > 0n) out.push({ txn, id: `quickbooks-${txn}:${out.length}`, date, debit: d.account, credit: c.account, money: { amount: fromMinor(minor), currency }, description: (d.text || c.text || "Made in QuickBooks").slice(0, 300) });
      d.left -= minor; c.left -= minor;
      if (d.left === 0n) debits.shift();
      if (c.left === 0n) credits.shift();
    }
    if (debits.some((l) => l.left) || credits.some((l) => l.left)) throw unread();
    return out;
  });
}
