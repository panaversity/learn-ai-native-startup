// Why: the one table of which role may do what. Every tool, route and process start is checked against it.
export const ROLES = ["owner", "reviewer", "viewer"] as const;
export type Role = (typeof ROLES)[number];

const everyone: readonly Role[] = ROLES;
const owner: readonly Role[] = ["owner"];
const reviewer: readonly Role[] = ["reviewer"];
/** Those who may see single bank lines and what people said about them. A line can be somebody's wages. */
const books: readonly Role[] = ["owner", "reviewer"];

/** Anything not listed is refused. */
export const ALLOWED: Record<string, readonly Role[]> = {
  // Reading
  ask_books: everyone, show_dashboard: everyone, get_close_status: everyone, read_accounts: everyone, suggest_category: everyone,
  list_transactions: books, search_documents: books, match_lines: books, read_case: books, list_questions: books, list_open_questions: books, list_exceptions: books, see_bills: books, find_double_payments: books, read_report: books, get_job_status: books,
  // Talking to the worker, which then has this person's rights and no more
  send_feedback: everyone, send_message: everyone, link_number: everyone, connect_app: everyone, disconnect_app: everyone,
  // Running the shop's books
  import_records: owner, undo_expense: owner, start_close: owner, note_on_case: owner, ask_owner: owner, answer_question: owner, send_bill: owner, save_review_draft: owner,
  record_expense: owner, request_approval: owner, close_month: owner, post_entries: owner, execute: owner,
  // The second pair of eyes
  list_approvals: reviewer, review_close: reviewer, approve_close: reviewer, decide: reviewer, decide_close: reviewer, settle: reviewer,
  // In our own company only: src/company/. Its workers sort and call, and a person takes it
  sort_report: owner, file_ticket: owner, work_desk: books,
  // What a person's AI app may be told about
  "close.waiting_for_you": owner, "close.ready_to_approve": reviewer, "close.ended": owner,
  // Running the shop's account
  manage_documents: books, manage_names: owner, change_settings: owner, manage_keys: owner, manage_ai_apps: owner, manage_billing: owner, manage_sso: owner, invite: owner, remove_member: owner, read_access: owner,
};
export const may = (role: Role, action: string): boolean => ALLOWED[action]?.includes(role) ?? false;
