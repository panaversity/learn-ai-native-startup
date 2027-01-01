// Why: the books kept in our own Postgres. Row-level security limits every query to the caller's company.
import type { Db, Query } from "../db.ts";
import { type Account, type BankLine, type BankPart, type BookedEntry, type Caller, type Entry, type Imported, type LedgerPort, type OpenDocument, type Receipt, Refused, type Statement } from "./port.ts";

const constraint = (error: unknown) => (error as { constraint?: string }).constraint ?? "";

/** All lines in one statement, so that a month of them doesn't take a trip to the database each. */
const insertLines = (q: Query, companyId: string, period: string, lines: BankLine[], onConflict = "") =>
  q(`INSERT INTO bank_lines (company_id, bank_id, period, date, amount, currency, direction, reference, is_reversal, account)
     SELECT $1, "bankId", $3, date, (money->>'amount')::numeric, money->>'currency', direction, reference, "isReversal", account
     FROM jsonb_to_recordset($2) AS t("bankId" text, date date, money jsonb, direction text, reference text, "isReversal" boolean, account text) ${onConflict} RETURNING 1`, [companyId, JSON.stringify(lines), period]);

export class NativeNeonLedger implements LedgerPort {
  constructor(private readonly db: Db) {}

  private tx<T>(caller: Caller, work: (q: Query) => Promise<T>): Promise<T> {
    return this.db.tx(caller.companyId, work);
  }

  async listAccounts(caller: Caller): Promise<Account[]> {
    const rows = await this.tx(caller, (q) => q<Account & { owner_only: boolean }>("SELECT code, name, kind, owner_only FROM accounts ORDER BY code"));
    return rows.map(({ owner_only, ...a }) => ({ ...a, ...(owner_only && { ownerOnly: true }) }));
  }

  async listTransactions(caller: Caller, period: string): Promise<BankLine[]> {
    const rows = await this.tx(caller, (q) =>
      q<{ bank_id: string; date: string; amount: string; currency: string; direction: "in" | "out"; reference: string; is_reversal: boolean; account: string | null }>(
        "SELECT bank_id, date::text, amount, currency, direction, reference, is_reversal, account FROM bank_lines WHERE period = $1 ORDER BY date, bank_id", [period]),
    );
    return rows.map((r) => ({ bankId: r.bank_id, date: r.date, money: { amount: r.amount, currency: r.currency }, direction: r.direction, reference: r.reference, isReversal: r.is_reversal, ...(r.account && { account: r.account }) }));
  }

  async listOpenDocuments(caller: Caller): Promise<OpenDocument[]> {
    const rows = await this.tx(caller, (q) =>
      q<{ document_id: string; number: string; kind: OpenDocument["kind"]; open_amount: string; currency: string; date: string; account: string }>(
        `SELECT document_id, number, kind, open_amount, currency, expected_date::text AS date, account FROM open_documents d
         WHERE NOT EXISTS (SELECT 1 FROM entries e WHERE e.document_id = d.document_id) ORDER BY document_id`),
    );
    return rows.map((r) => ({ id: r.document_id, number: r.number, kind: r.kind, open: { amount: r.open_amount, currency: r.currency }, expectedDate: r.date, account: r.account }));
  }

  async listEntries(caller: Caller, period: string): Promise<Entry[]> {
    return (await this.listBooked(caller, period)).map(({ id: _, supplier: __, ...entry }) => entry);
  }

  async listBooked(caller: Caller, period: string): Promise<BookedEntry[]> {
    const rows = await this.tx(caller, (q) =>
      q<{ id: string; date: string; debit: string; credit: string; amount: string; currency: string; description: string; bank_id: string | null; document_id: string | null; undoes: string | null; supplier: string | null }>(
        `SELECT idempotency_key || ':' || line_no AS id, e.date::text, debit, credit, e.amount, e.currency, description, bank_id, document_id, undoes, supplier
         FROM entries e JOIN postings USING (company_id, idempotency_key) LEFT JOIN receipts USING (company_id, idempotency_key)
         WHERE period = $1 ORDER BY posted_at, idempotency_key, line_no`, [period]),
    );
    return rows.map(({ amount, currency, bank_id, document_id, undoes, supplier, ...r }) => ({ ...r, money: { amount, currency }, ...(bank_id && { bankId: bank_id }), ...(document_id && { documentId: document_id }), ...(undoes && { undoes }), ...(supplier && { supplier }) }));
  }

  async statement(caller: Caller, period: string): Promise<Statement | null> {
    const [row] = await this.tx(caller, (q) => q<Omit<Statement, "parts"> & { parts: BankPart[] | null }>("SELECT opening, closing, currency, closed_at IS NOT NULL AS closed, parts FROM statements WHERE period = $1", [period]));
    if (!row) return null;
    const { parts, ...all } = row;
    return { ...all, ...(parts && { parts }) };
  }

  async findReceipt(caller: Caller, r: Receipt) {
    const [row] = await this.tx(caller, (q) =>
      q<{ same_file: boolean }>(
        `SELECT sha256 = $1 AS same_file FROM receipts
         WHERE sha256 = $1 OR (lower(trim(supplier)) = lower(trim($2)) AND date = $3 AND amount = $4 AND currency = $5)
         ORDER BY 1 DESC LIMIT 1`, [r.sha256, r.supplier, r.date, r.money.amount, r.money.currency]),
    );
    return row ? (row.same_file ? "same_file" as const : "same_details" as const) : null;
  }

  async addBankLines(caller: Caller, period: string, lines: BankLine[]) {
    return (await this.tx(caller, (q) => insertLines(q, caller.companyId, period, lines, "ON CONFLICT (company_id, bank_id) DO NOTHING"))).length;
  }

  async postEntries(caller: Caller, period: string, entries: Entry[], key: string, receipt?: Receipt): Promise<void> {
    try {
      await this.tx(caller, async (q) => {
        // The insert claims the key: a second call waits here, then finds it taken.
        const claimed = await q("INSERT INTO postings (company_id, idempotency_key, period) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING 1", [caller.companyId, key, period]);
        if (claimed.length === 0) return;
        // The lock stops the month from closing between this check and our commit.
        const [month] = await q<{ closed: boolean }>("SELECT closed_at IS NOT NULL AS closed FROM statements WHERE period = $1 FOR UPDATE", [period]);
        if (month?.closed) throw new Refused("PERIOD_CLOSED", `${period} is closed`);
        await q(`INSERT INTO entries (company_id, idempotency_key, line_no, date, debit, credit, amount, currency, description, bank_id, document_id, undoes)
                 SELECT $1, $2, e.no - 1, (e.x->>'date')::date, e.x->>'debit', e.x->>'credit', (e.x#>>'{money,amount}')::numeric, e.x#>>'{money,currency}', e.x->>'description', e.x->>'bankId', e.x->>'documentId', e.x->>'undoes'
                 FROM jsonb_array_elements($3) WITH ORDINALITY AS e(x, no)`, [caller.companyId, key, JSON.stringify(entries)]);
        if (receipt) {
          await q("INSERT INTO receipts VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
            [caller.companyId, key, receipt.sha256, receipt.supplier, receipt.date, receipt.money.amount, receipt.tax ?? null, receipt.money.currency, receipt.repeatApproved ?? false]);
        }
      });
    } catch (error) {
      if (/^(entries_company_id_bank_id_key|document_settled_once|undone_once)$/.test(constraint(error))) throw new Refused("ALREADY_BOOKED", "A bank line, document or undone entry in this posting is already booked");
      if (/^receipt_(file|details)_once$/.test(constraint(error))) throw new Refused("DUPLICATE_RECEIPT", "This receipt was recorded a moment ago");
      if (/^entries_company_id_(debit|credit)_fkey$/.test(constraint(error))) throw new Refused("UNKNOWN_ACCOUNT", "An account in this posting doesn't exist");
      throw error;
    }
  }

  async importRecords(caller: Caller, period: string, r: Imported, key: string): Promise<void> {
    const { companyId } = caller;
    try {
      await this.tx(caller, async (q) => {
        const claimed = await q("INSERT INTO postings (company_id, idempotency_key, period) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING 1", [companyId, key, period]);
        if (claimed.length === 0) return;
        if (r.statement) await q("INSERT INTO statements (company_id, period, opening, closing, currency, parts) VALUES ($1, $2, $3, $4, $5, $6)", [companyId, period, r.statement.opening, r.statement.closing, r.currency, r.statement.parts ? JSON.stringify(r.statement.parts) : null]);
        // One statement for each table, so that a month of lines doesn't take a trip to the database each.
        await q(`INSERT INTO accounts (company_id, code, name, kind, owner_only) SELECT $1, code, name, kind, coalesce("ownerOnly", false) FROM jsonb_to_recordset($2) AS t(code text, name text, kind text, "ownerOnly" boolean)`, [companyId, JSON.stringify(r.accounts)]);
        await insertLines(q, companyId, period, r.lines);
        await q(`INSERT INTO open_documents (company_id, document_id, number, kind, open_amount, currency, expected_date, account)
                 SELECT $1, id, number, kind, (open->>'amount')::numeric, open->>'currency', "expectedDate", account
                 FROM jsonb_to_recordset($2) AS t(id text, number text, kind text, open jsonb, "expectedDate" date, account text)`, [companyId, JSON.stringify(r.documents)]);
      });
    } catch (error) {
      if (/^(statements|accounts|bank_lines|open_documents)_pkey$/.test(constraint(error))) throw new Refused("ALREADY_THERE", "Some of these records are in the books already");
      throw error;
    }
  }

  async closePeriod(caller: Caller, period: string): Promise<void> {
    await this.tx(caller, (q) => q("UPDATE statements SET closed_at = now() WHERE period = $1 AND closed_at IS NULL", [period]));
  }

  async wasPosted(caller: Caller, key: string): Promise<boolean> {
    return (await this.tx(caller, (q) => q("SELECT 1 FROM postings WHERE idempotency_key = $1", [key]))).length > 0;
  }
}
