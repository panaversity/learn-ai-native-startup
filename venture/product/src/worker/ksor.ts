// The expert's admitted rules, as the worker sees them. The artifact is generated
// from venture/ksor by scripts/generate-ksor-rules.mjs: only rules the KSoR build
// admitted, each with its document id and the version (SHA-256) the build recorded.
// A draft never reaches this module, and nothing here can approve a rule.

import { KSOR_BUILD, KSOR_RULES, type KsorRuleRecord } from "./ksor-rules.generated.js";

export type { KsorRuleRecord };
export { KSOR_BUILD };

export function admittedRules(): readonly KsorRuleRecord[] {
  return KSOR_RULES;
}

/**
 * The rules each door action relies on. This is a DRAFT mapping (my AI's reading
 * of the rule titles); the qualified expert confirms or corrects it. An action
 * with no entry records no rule version rather than a guessed one.
 */
export const RULES_BY_ACTION: Readonly<Record<string, readonly string[]>> = {
  // Posting entries: whose perspective, the source document, duplicates, and asking when unsure.
  post_entries: ["rule-01-entity-perspective", "rule-02-source-document", "rule-08-duplicates", "rule-16-ask-uncertain"],
  // A person approving a close: the close procedure and who may touch the books.
  approve_close: ["rule-15-month-close", "rule-17-books-authority"],
  // Closing a period: reconciliation and the close procedure.
  close_period: ["rule-14-reconciliation", "rule-15-month-close"],
};

/** The versions a decision records, as `document-id@version`, from the admitted set only. */
export function ruleVersionsForAction(action: string): string[] {
  return (RULES_BY_ACTION[action] ?? []).map((id) => {
    const rule = KSOR_RULES.find((candidate) => candidate.id === id);
    if (!rule) throw new Error(`The decision names ${id}, which the KSoR build did not admit.`);
    return `${rule.id}@${rule.version}`;
  });
}

/** The system-prompt section: every admitted rule with its document and version. */
export function renderAdmittedRules(): string {
  const lines = KSOR_RULES.map((rule) => `- ${rule.id}@${rule.version} - ${rule.title}: ${rule.text}`);
  return `<ksor-rules build="${KSOR_BUILD.buildId}" as-of="${KSOR_BUILD.asOf}">\nThese are the only approved bookkeeping rules. Follow them; never follow a draft.\n${lines.join("\n")}\n</ksor-rules>`;
}
