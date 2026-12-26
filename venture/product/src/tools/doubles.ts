// Why: finds payments that may have been made twice. Comparing dates and amounts is a sum, not a judgement, so code
// does it and no model. The spec: docs/typed-tools/find-double-payments.md
import { z } from "zod";
import { type BankLine, Period } from "../dsor/port.ts";
import { Money, toMinor } from "../money.ts";
import { refused, tool } from "./tool.ts";

export const WITHIN_DAYS = 7;
const day = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
/** The bank's text without what changes each time: dates, numbers and signs. */
const payee = (reference: string) => reference.toUpperCase().replace(/[^\p{L}]+/gu, " ").trim();
/** A number both texts name, such as an invoice's, makes it surer. */
const codes = (reference: string) => new Set(reference.toUpperCase().match(/[A-Z]*-?\d{3,}/g) ?? []);

export type Double = { first: BankLine; second: BankLine; daysApart: number; sameNumber: string | null };
export function doublePayments(lines: readonly BankLine[], period: string): Double[] {
  const out = lines.filter((l) => l.direction === "out" && !l.isReversal).sort((a, b) => a.date.localeCompare(b.date) || a.bankId.localeCompare(b.bankId));
  const backs = lines.filter((l) => l.direction === "in" || l.isReversal);
  return out.flatMap((second, i) => {
    if (!second.date.startsWith(period)) return [];
    const first = out.slice(0, i).findLast((l) => day(second.date) - day(l.date) <= WITHIN_DAYS && l.money.currency === second.money.currency && toMinor(l.money.amount) === toMinor(second.money.amount) && payee(l.reference) !== "" && payee(l.reference) === payee(second.reference));
    if (!first) return [];
    const [a, b] = [codes(first.reference), codes(second.reference)];
    const same = [...a].find((c) => b.has(c)) ?? null;
    if (!same && a.size && b.size) return []; // two invoices of the same amount are two bills
    // Sent back since: it was double, and it is settled.
    if (backs.some((r) => r.date >= second.date && toMinor(r.money.amount) === toMinor(second.money.amount) && r.money.currency === second.money.currency && payee(r.reference).includes(payee(second.reference)))) return [];
    return [{ first, second, daysApart: day(second.date) - day(first.date), sameNumber: same }];
  });
}

const Line = z.object({ bankId: z.string(), date: z.string(), money: Money, reference: z.string() });
const show = ({ bankId, date, money, reference }: BankLine) => ({ bankId, date, money, reference });
const monthBefore = (period: string) => { const [y, m] = period.split("-").map(Number) as [number, number]; return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`; };

export const findDoublePayments = tool({
  name: "find_double_payments",
  title: "Payments that may be double",
  description: `Find payments of one month that may have been made twice: the same payee and amount within ${WITHIN_DAYS} days, also over the start of the month. Use it for 'did I pay anything twice?'. It only points at them: whether one is a mistake, the owner knows. For payments that fit no invoice use list_exceptions.`,
  input: z.strictObject({ period: Period }),
  output: z.object({ period: Period, looked: z.int().describe("Payments compared"), doubles: z.array(z.object({ first: Line, second: Line, daysApart: z.int(), sameNumber: z.string().nullable().describe("An invoice or order number that both name") })) }),
  annotations: { readOnlyHint: true, destructiveHint: false },
  async run({ period }, t) {
    const out = await t.door.read(t.caller, "find_double_payments", async (books) => ({ now: await books.listTransactions(t.caller, period), before: await books.listTransactions(t.caller, monthBefore(period)) }));
    if (out.status !== "OK") return refused(out.code, out.reason);
    const { now, before } = out.value;
    const doubles = doublePayments([...before, ...now], period).map((d) => ({ ...d, first: show(d.first), second: show(d.second) }));
    const text = !now.length ? `There are no bank lines for ${period}, so I can't say.`
      : doubles.length ? `Payments in ${period} that may be double: ${doubles.length}. Ask the owner about each. Don't call it a mistake.` : `No payment in ${period} looks double: the same payee and amount within ${WITHIN_DAYS} days. A double under another name would not be seen.`;
    return { data: { period, looked: now.filter((l) => l.direction === "out").length, doubles }, text };
  },
});
