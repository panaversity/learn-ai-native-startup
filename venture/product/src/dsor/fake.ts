// Why: books in memory, for tests. It can also lose an answer, as a real system does.
import { type Account, type BankLine, type BookedEntry, type Caller, type Entry, type Imported, type LedgerPort, type OpenDocument, type Receipt, Refused, type Statement } from "./port.ts";

type Books = {
  accounts: Account[];
  documents: OpenDocument[];
  statements: Map<string, Statement>;
  lines: Map<string, { period: string; line: BankLine }>;
  postings: Map<string, { period: string; entries: Entry[]; receipt?: Receipt | undefined }>;
};
type Start = { companyId: string; accounts: Account[]; documents: OpenDocument[]; lines: BankLine[]; statement: { period: string; opening: string; closing: string; currency: string } };

export class FakeLedger implements LedgerPort {
  private readonly books = new Map<string, Books>();
  nextPost: "lost_before_posting" | "lost_after_posting" | null = null;
  posts = 0;

  constructor(shops: Start[]) {
    for (const { companyId, accounts, documents, lines, statement: { period, ...statement } } of shops) {
      this.books.set(companyId, {
        accounts, documents,
        statements: new Map([[period, { ...statement, closed: false }]]),
        lines: new Map(lines.map((line) => [line.bankId, { period, line }])),
        postings: new Map(),
      });
    }
  }

  private of(caller: Caller): Books {
    const books = this.books.get(caller.companyId);
    if (!books) throw new Error("This company has no books");
    return books;
  }

  async listAccounts(caller: Caller) { return this.of(caller).accounts; }
  async listOpenDocuments(caller: Caller) {
    const settled = new Set([...this.of(caller).postings.values()].flatMap((p) => p.entries.map((e) => e.documentId)));
    return this.of(caller).documents.filter((d) => !settled.has(d.id));
  }
  async listTransactions(caller: Caller, period: string) {
    return [...this.of(caller).lines.values()].filter((l) => l.period === period).map((l) => l.line)
      .sort((a, b) => a.date.localeCompare(b.date) || a.bankId.localeCompare(b.bankId));
  }
  async listEntries(caller: Caller, period: string) {
    return [...this.of(caller).postings.values()].filter((p) => p.period === period).flatMap((p) => p.entries);
  }
  async listBooked(caller: Caller, period: string): Promise<BookedEntry[]> {
    return [...this.of(caller).postings].filter(([, p]) => p.period === period)
      .flatMap(([key, p]) => p.entries.map((e, i) => ({ ...e, id: `${key}:${i}`, ...(p.receipt && { supplier: p.receipt.supplier }) })));
  }
  async statement(caller: Caller, period: string) {
    const found = this.of(caller).statements.get(period);
    return found ? { ...found } : null;
  }
  async findReceipt(caller: Caller, r: Receipt) { return this.seen(caller, r); }
  private seen(caller: Caller, r: Receipt) {
    const kept = [...this.of(caller).postings.values()].flatMap((p) => p.receipt ?? []);
    if (kept.some((k) => k.sha256 === r.sha256)) return "same_file" as const;
    const details = (k: Receipt) => [k.supplier.trim().toLowerCase(), k.date, k.money.amount, k.money.currency].join("|");
    return kept.some((k) => details(k) === details(r)) ? ("same_details" as const) : null;
  }
  async addBankLines(caller: Caller, period: string, added: BankLine[]) {
    const { lines } = this.of(caller);
    const before = lines.size;
    for (const line of added) if (!lines.has(line.bankId)) lines.set(line.bankId, { period, line });
    return lines.size - before;
  }

  async postEntries(caller: Caller, period: string, entries: Entry[], key: string, receipt?: Receipt) {
    this.posts += 1;
    const lost = this.nextPost;
    this.nextPost = null;
    if (lost === "lost_before_posting") throw new Error("timeout");
    const books = this.of(caller);
    if (!books.postings.has(key)) {
      if (books.statements.get(period)?.closed) throw new Refused("PERIOD_CLOSED", `${period} is closed`);
      const codes = new Set(books.accounts.map((a) => a.code));
      if (entries.some((e) => !codes.has(e.debit) || !codes.has(e.credit))) throw new Refused("UNKNOWN_ACCOUNT", "An account in this posting doesn't exist");
      const all = [...[...books.postings.values()].flatMap((p) => p.entries), ...entries];
      for (const field of ["bankId", "documentId", "undoes"] as const) {
        const used = all.flatMap((e) => e[field] ?? []);
        if (new Set(used).size !== used.length) throw new Refused("ALREADY_BOOKED", "A bank line, document or undone entry in this posting is already booked");
      }
      if (receipt && !receipt.repeatApproved && this.seen(caller, receipt)) throw new Refused("DUPLICATE_RECEIPT", "This receipt was recorded a moment ago");
      books.postings.set(key, { period, entries: structuredClone(entries), receipt });
    }
    if (lost === "lost_after_posting") throw new Error("timeout");
  }
  async importRecords(caller: Caller, period: string, r: Imported, key: string) {
    const books = this.of(caller);
    if (books.postings.has(key)) return;
    const there = (r.statement && books.statements.has(period)) || r.lines.some((l) => books.lines.has(l.bankId)) ||
      r.accounts.some((a) => books.accounts.some((b) => b.code === a.code)) || r.documents.some((d) => books.documents.some((b) => b.id === d.id));
    if (there) throw new Refused("ALREADY_THERE", "Some of these records are in the books already");
    if (r.statement) books.statements.set(period, { ...r.statement, currency: r.currency, closed: false });
    for (const line of r.lines) books.lines.set(line.bankId, { period, line });
    books.accounts = [...books.accounts, ...r.accounts];
    books.documents = [...books.documents, ...r.documents];
    books.postings.set(key, { period, entries: [] });
  }

  async closePeriod(caller: Caller, period: string) {
    const statement = this.of(caller).statements.get(period);
    if (statement) statement.closed = true;
  }
  async wasPosted(caller: Caller, key: string) { return this.of(caller).postings.has(key); }
}
