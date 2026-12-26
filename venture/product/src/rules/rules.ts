// Why: the rules the expert approved, as code can check them. A rule that isn't
// admitted by `ksor build` isn't here, and without a rule a person decides.
import { z } from "zod";
import { Money, toMinor } from "../money.ts";
import admitted from "./admitted.json" with { type: "json" };

const Control = z.discriminatedUnion("control", [
  z.strictObject({ control: z.literal("expense_limit"), ...Money.shape }),
  z.strictObject({ control: z.literal("category"), account: z.string(), words: z.array(z.string().min(2)).min(1) }),
]);

export const Rule = z.object({ document: z.string(), version: z.string(), control: Control });
export type Rule = z.infer<typeof Rule>;
/** What a decision keeps: which rule, in which version, and what it said. */
export type Applied = { document: string; version: string; result: string };

export const admittedRules = (): Rule[] => z.array(Rule).parse(admitted);

/** The rule that sets how much an owner may record alone, in this currency. */
export function expenseLimit(rules: Rule[], currency: string): { rule: Rule; minor: bigint } | null {
  const found = rules.filter((r) => r.control.control === "expense_limit" && r.control.currency === currency);
  const [rule] = found;
  if (!rule || found.length > 1 || rule.control.control !== "expense_limit") return null; // two limits: a person decides
  return { rule, minor: toMinor(rule.control.amount) };
}

/** The one category rule that fits what was bought. None, or two that disagree: a person decides. */
export function categoryFor(rules: Rule[], what: string): { rule: Rule; account: string } | null {
  const words = new Set(what.toLowerCase().match(/\p{L}+/gu) ?? []);
  const fits = rules.flatMap((rule) =>
    rule.control.control === "category" && rule.control.words.some((w) => words.has(w.toLowerCase())) ? [{ rule, account: rule.control.account }] : [],
  );
  return new Set(fits.map((f) => f.account)).size === 1 ? fits[0]! : null;
}
