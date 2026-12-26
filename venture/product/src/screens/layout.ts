// Why: the approved parts, and the only questions each can show. The tool, the server and the screen read this one list.
import { z } from "zod";
import { Period } from "../dsor/port.ts";

export const Money = z.enum(["income", "spending", "profit", "cash"]);
export const Asked = z.discriminatedUnion("part", [
  z.strictObject({ part: z.literal("figure"), show: Money, period: Period, against: Period.optional().describe("An earlier month, to say how much it changed") }).describe("One amount with its source. For 'how much did we make in November?'"),
  z.strictObject({ part: z.literal("comparison"), show: z.enum(["spending_by_category", "spending_by_supplier", "income_by_category"]), period: Period, against: Period.optional().describe("Another month, side by side") }).describe("What an amount is made of, largest first. For 'where does our money go?' and 'what costs more than last month?'"),
  z.strictObject({ part: z.literal("trend"), show: Money, to: Period.describe("The last month"), months: z.int().min(3).max(12) }).describe("One amount month by month. For 'are we growing?'. Not for two months: use figure or comparison with against"),
  z.strictObject({ part: z.literal("status_board"), show: z.enum(["closes"]), to: Period.describe("The last month"), months: z.int().min(1).max(12) }).describe("How far the close of each month is. For 'which months are done?'"),
  z.strictObject({ part: z.literal("to_do"), show: z.enum(["open_questions", "months_to_sign"]) }).describe("What waits for this person, to open and do. open_questions for the owner, months_to_sign for the accountant"),
]);
export type Asked = z.infer<typeof Asked>;
export const Layout = z.strictObject({ parts: z.array(Asked).min(1).max(4).describe("Two or three are usually enough. The one that answers the question comes first") });

const facts = { title: z.string(), source: z.string(), gaps: z.array(z.string()).describe("What is missing. Tell the person") };
const Amount = z.string().nullable().describe("Exact, or null: not known. Null is not zero");
const Shown = z.discriminatedUnion("part", [
  z.object({ part: z.literal("figure"), ...facts, period: Period, amount: Amount, closed: z.boolean(), against: z.object({ period: Period, amount: Amount, change: Amount }).nullable() }),
  z.object({ part: z.literal("comparison"), ...facts, period: Period, against: Period.nullable(), total: Amount, closed: z.boolean(), rows: z.array(z.object({ name: z.string(), amount: Amount, before: Amount })) }),
  z.object({ part: z.literal("trend"), ...facts, points: z.array(z.object({ period: Period, amount: Amount, closed: z.boolean() })) }),
  z.object({ part: z.literal("status_board"), ...facts, months: z.array(z.object({ period: Period, status: z.string(), says: z.string(), jobId: z.string().nullable() })) }),
  z.object({ part: z.literal("to_do"), ...facts, kind: z.enum(["open_questions", "months_to_sign"]), count: z.int(), items: z.array(z.object({ id: z.string(), label: z.string(), detail: z.string() })) }),
  z.object({ part: z.literal("not_shown"), title: z.string(), why: z.string() }),
]);
export type Shown = z.infer<typeof Shown>;
export const Dashboard = z.object({ readAt: z.string(), currency: z.string(), asked: Layout, parts: z.array(Shown) });
export type Dashboard = z.infer<typeof Dashboard>;
