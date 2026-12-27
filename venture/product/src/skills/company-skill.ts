// Step 39: a company's own skill, built from its settings.
// The chart of accounts, the approval limit and the owner's rules are the
// customer's, not the firm's; the skill carries them so the customer's own AI
// app does the work this company's way. It starts as a draft: only the owner's
// approval serves it.

import { formatMoney, type Currency } from "../core/money.js";
import { skillVersionSchema, type SkillVersion } from "./types.js";

export type CompanySettings = {
  companyName: string;
  chartOfAccounts: Array<{ code: string; name: string }>;
  approvalLimitMinor: bigint;
  currency: Currency;
  /** The owner's own rules, in their words. */
  ownerRules: string[];
  now: Date;
};

export function buildCompanySkill(settings: CompanySettings): SkillVersion {
  const accounts = settings.chartOfAccounts.map((account) => `| ${account.code} | ${account.name} |`).join("\n");
  const rules = settings.ownerRules.length === 0 ? "_No rules recorded yet._" : settings.ownerRules.map((rule) => `- ${rule}`).join("\n");
  const body = [
    `# ${settings.companyName}: how we keep our books`,
    "",
    "## Chart of accounts",
    "",
    "| code | name |",
    "| --- | --- |",
    accounts,
    "",
    "## Approval limit",
    "",
    `Anything at or above ${formatMoney({ amountMinor: settings.approvalLimitMinor, currency: settings.currency })} waits for the reviewer.`,
    "",
    "## The owner's rules",
    "",
    rules,
    "",
    "## How to use this",
    "",
    "When you categorise an entry, use only the codes above. When an amount is at or above the limit, say that it needs the reviewer instead of posting it. When a rule applies, follow it; when two rules conflict, ask the owner.",
  ].join("\n");
  return skillVersionSchema.parse({
    skillId: "company-bookkeeping",
    version: 1,
    name: `${settings.companyName} bookkeeping rules`,
    description: `Use when keeping or closing ${settings.companyName}'s books: its chart of accounts, approval limit and owner's rules.`,
    body,
    status: "draft",
    createdAt: settings.now.toISOString(),
  });
}
