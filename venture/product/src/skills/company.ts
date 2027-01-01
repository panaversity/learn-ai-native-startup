// Why: one shop's own way of keeping its books, as a skill for its people's AI apps. It is made from the shop's
// settings and the owner's own rules, and nobody gets a version before the owner approved exactly that text.
import { hex } from "../crypto.ts";
import type { Query } from "../db.ts";
import type { Caller } from "../dsor/port.ts";
import { fromMinor } from "../money.ts";
import { admittedRules, expenseLimit } from "../rules/rules.ts";

export const NAME = "our-books";
export const MOST_RULES = 20;
export const RULE_LENGTH = 200;

export type Version = { version: number; house_rules: string[]; content: string; sha256: string; status: "draft" | "approved" | "retired" };

const sha256 = async (text: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
const oneLine = (text: string) => text.replace(/[\s\p{Cc}]+/gu, " ").trim();
/** The owner's lines, as they typed them, without marks that would make a heading or a link of them. */
export const rulesFrom = (text: string): string[] => text.split("\n").map((l) => oneLine(l).replace(/^[-*#>\s]+/, "")).filter(Boolean);

/** What the skill would say now. Accounts that not every role may see are left out: the skill is the same for everyone in the shop. */
export async function render(q: Query, houseRules: string[]): Promise<string> {
  const [shop] = await q<{ name: string; currency: string }>("SELECT name, currency FROM companies");
  const accounts = await q<{ name: string; kind: string }>("SELECT name, kind FROM accounts WHERE kind IN ('income', 'expense') AND NOT owner_only ORDER BY kind, name");
  const [day] = await q<{ close_day: number }>("SELECT close_day FROM close_schedule WHERE company_id = NULLIF(current_setting('app.company_id', true), '')");
  const limit = expenseLimit(admittedRules(), shop!.currency);
  const of = (kind: string) => accounts.filter((a) => a.kind === kind).map((a) => `- ${oneLine(a.name)}`).join("\n") || "- none yet";
  const about = `How ${oneLine(shop!.name)} keeps its books: its categories, its own rules and when it closes a month. Use it before you record an expense, sort a payment or answer a question about this shop's books in CloseBook. Not for another shop, and not for tax.`;
  return `---
name: ${NAME}
description: ${JSON.stringify(about)}
---

# How this shop keeps its books

The owner approved this text. It tells you how the shop works. It gives nobody more rights: CloseBook checks every action itself.

## The shop's own rules

${houseRules.map((r) => `- ${r}`).join("\n") || "- none yet"}

If a rule here disagrees with what CloseBook answers, say so and ask the person. Don't choose.

## Categories

Costs:

${of("expense")}

Income:

${of("income")}

Use these names as they are. If none fits, say so. Don't make up a new one.

## Amounts and dates

- Currency: ${shop!.currency}.
- ${limit ? `An owner's expense of up to ${fromMinor(limit.minor)} ${shop!.currency} is recorded at once. A larger one waits for the accountant.` : "Every expense waits for the accountant."}
- ${day ? `The close of the month before starts on day ${day.close_day} of each month.` : "Nobody has set a day for the close. The owner starts it."}
- Take every amount from a CloseBook tool. This text holds none on purpose.
`;
}

/** Makes the next version. It is a draft: nobody is given it. */
export async function draft(q: Query, { companyId, memberId }: Caller, houseRules: string[]): Promise<number> {
  await q("SELECT pg_advisory_xact_lock(hashtext('skill:' || $1))", [companyId]);
  const content = await render(q, houseRules);
  const [made] = await q<{ version: number }>(
    "INSERT INTO company_skills (company_id, version, house_rules, content, sha256, made_by) SELECT $1, coalesce(max(version), 0) + 1, $2, $3, $4, $5 FROM company_skills RETURNING version",
    [companyId, houseRules, content, await sha256(content), memberId]);
  return made!.version;
}

/** The owner approves the newest version, and exactly the text they were shown. False: it isn't that text, or not a draft any more. */
export async function approve(q: Query, { companyId, memberId }: Caller, version: number, shown: string): Promise<boolean> {
  await q("SELECT pg_advisory_xact_lock(hashtext('skill:' || $1))", [companyId]);
  const [found] = await q("SELECT 1 FROM company_skills WHERE version = $1 AND sha256 = $2 AND status = 'draft' AND version = (SELECT max(version) FROM company_skills)", [version, shown]);
  if (!found) return false;
  await q("UPDATE company_skills SET status = 'retired' WHERE status = 'approved'");
  await q("UPDATE company_skills SET status = 'approved', approved_by = $2, approved_at = now() WHERE version = $1", [version, memberId]);
  await q("INSERT INTO audit (company_id, kind, operation, outcome, member_id, via, payload_hash, reason) VALUES ($1, 'decision', 'approve_skill', 'ALLOW', $2, 'direct', $3, $4)", [companyId, memberId, shown, `${NAME}, version ${version}`]);
  return true;
}

/** Takes the skill away from every app. */
export async function withdraw(q: Query, { companyId, memberId }: Caller): Promise<void> {
  const [gone] = await q<{ version: number; sha256: string }>("UPDATE company_skills SET status = 'retired' WHERE status = 'approved' RETURNING version, sha256");
  if (gone) await q("INSERT INTO audit (company_id, kind, operation, outcome, member_id, via, payload_hash, reason) VALUES ($1, 'decision', 'withdraw_skill', 'ALLOW', $2, 'direct', $3, $4)", [companyId, memberId, gone.sha256, `${NAME}, version ${gone.version}`]);
}

export const versions = (q: Query): Promise<Version[]> => q<Version>("SELECT version, house_rules, content, sha256, status FROM company_skills ORDER BY version DESC");
