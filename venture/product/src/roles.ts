// Why: the one table of which role may do what. Every tool, route and process start is checked against it.
export const ROLES = ["owner", "reviewer", "viewer"] as const;
export type Role = (typeof ROLES)[number];

const everyone: readonly Role[] = ROLES;
const owner: readonly Role[] = ["owner"];
const reviewer: readonly Role[] = ["reviewer"];

/** Anything not listed is refused. */
export const ALLOWED: Record<string, readonly Role[]> = {
  // Reading
  list_transactions: everyone, match_lines: everyone, suggest_category: everyone, read_case: everyone, list_questions: everyone,
  // Talking to the worker, which then has this person's rights and no more
  send_message: everyone, link_number: everyone,
  // Running the shop's books
  start_close: owner, note_on_case: owner, ask_owner: owner, answer_question: owner,
  record_expense: owner, request_approval: owner, close_month: owner, post_entries: owner, execute: owner,
  // The second pair of eyes
  list_approvals: reviewer, decide: reviewer, settle: reviewer,
  // Running the shop's account
  change_settings: owner, invite: owner, remove_member: owner,
};
export const may = (role: Role, action: string): boolean => ALLOWED[action]?.includes(role) ?? false;
