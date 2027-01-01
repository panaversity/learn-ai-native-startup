// Why: one made-up shop, given to either adapter, so that both face the same month.
import { env } from "cloudflare:workers";
import { connect } from "../src/platform/connections.ts";
import { database, type Db } from "../src/db.ts";
import type { Account, BankLine, OpenDocument } from "../src/dsor/port.ts";
import type { Rule } from "../src/rules/rules.ts";

export type Shop = {
  companyId: string;
  adapter: string;
  accounts: Account[];
  documents: OpenDocument[];
  statement: { period: string; opening: string; closing: string; currency: string };
  lines: BankLine[];
};

export const usd = (amount: string) => ({ amount, currency: "USD" });
export const line = (bankId: string, date: string, direction: "in" | "out", amount: string, reference: string, more: Partial<BankLine> = {}): BankLine => ({
  bankId, date, direction, money: usd(amount), reference, isReversal: false, ...more,
});

/** Opening 1,000.00, plus 300.00 in, less 80.00 and 20.00 out, gives 1,200.00. */
export function demoShop(adapter = "native-neon", over: Partial<Shop> = {}): Shop {
  return {
    companyId: `shop-${crypto.randomUUID().slice(0, 8)}`,
    adapter,
    accounts: [
      { code: "bank", name: "Bank", kind: "bank" },
      { code: "cash", name: "Cash", kind: "cash" },
      { code: "owner", name: "Owner's money", kind: "owner" },
      { code: "in-transit", name: "Paid, not yet on the bank statement", kind: "other" },
      { code: "unsorted", name: "Not sorted yet", kind: "other" },
      { code: "sales", name: "Sales", kind: "income" },
      { code: "supplies", name: "Supplies", kind: "expense" },
      { code: "electricity", name: "Electricity", kind: "expense" },
    ],
    documents: [{ id: "doc-104", number: "INV-104", kind: "invoice", open: usd("300.00"), expectedDate: "2026-11-10", account: "sales" }],
    statement: { period: "2026-11", opening: "1000.00", closing: "1200.00", currency: "USD" },
    lines: [
      line("b1", "2026-11-10", "in", "300.00", "INV-104"),
      line("b2", "2026-11-14", "out", "80.00", "CITY ELECTRIC"),
      line("b3", "2026-11-20", "out", "20.00", "CARD 4411"),
    ],
    ...over,
  };
}

/** Connects the shop's bank feed. Gives its secret. */
export const feedOf = (companyId: string) => connect(env, companyId, "olive", "bank-feed");

export const appDb = (): Db => database(env.DATABASE_URL);

/** Puts the shop, its people, and its books into Postgres. Even the table owner must name the company. */
export async function seed(shop: Shop): Promise<Shop> {
  await database(env.OWNER_URL).tx(shop.companyId, async (q) => {
    await q("INSERT INTO companies VALUES ($1, 'Made-up shop', 'USD', $2)", [shop.companyId, shop.adapter]);
    await q("INSERT INTO subscriptions (company_id, trial_until) VALUES ($1, now() + interval '60 days')", [shop.companyId]); // free time, given by hand
    for (const [id, role] of [["olive", "owner"], ["rae", "reviewer"], ["vic", "viewer"]]) await q("INSERT INTO members VALUES ($1, $2, $3)", [shop.companyId, id, role]);
    for (const a of shop.accounts) await q("INSERT INTO accounts VALUES ($1, $2, $3, $4)", [shop.companyId, a.code, a.name, a.kind]);
    const s = shop.statement;
    await q("INSERT INTO statements VALUES ($1, $2, $3, $4, $5)", [shop.companyId, s.period, s.opening, s.closing, s.currency]);
    for (const d of shop.documents) await q("INSERT INTO open_documents VALUES ($1, $2, $3, $4, $5, $6, $7, $8)", [shop.companyId, d.id, d.number, d.kind, d.open.amount, d.open.currency, d.expectedDate, d.account]);
    for (const l of shop.lines) await q("INSERT INTO bank_lines VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)", [shop.companyId, l.bankId, s.period, l.date, l.money.amount, l.money.currency, l.direction, l.reference, l.isReversal]);
  });
  return shop;
}

/** Made-up rules for the tests. The product itself has none until the expert approves some. */
export const TEST_RULES: Rule[] = [
  { document: "test/expense-limit.md", version: "test-v1", control: { control: "expense_limit", amount: "100.00", currency: "USD" } },
  { document: "test/supplies.md", version: "test-v1", control: { control: "category", account: "supplies", words: ["cleaning", "packaging"] } },
];

export const rows = <T>(companyId: string, sql: string) => appDb().tx(companyId, (q) => q<T & Record<string, unknown>>(sql));

export const goodClose = {
  period: "2026-11",
  entries: [
    { date: "2026-11-10", debit: "bank", credit: "sales", money: usd("300.00"), description: "INV-104 paid", bankId: "b1" },
    { date: "2026-11-14", debit: "electricity", credit: "bank", money: usd("80.00"), description: "Electricity", bankId: "b2" },
  ],
  openLines: [{ bankId: "b3", why: "The owner hasn't said what it bought" }],
};
