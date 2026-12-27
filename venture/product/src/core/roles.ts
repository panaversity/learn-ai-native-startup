export type Role = "owner" | "reviewer" | "viewer";

export type Action =
  | "read_books"
  | "answer_question"
  | "record_expense"
  | "post_entries"
  | "approve_close"
  | "start_close"
  | "invite_member"
  | "change_settings";

// The one table: every check reads it, in the API, the tools, the MCP server and the Workflow.
const viewer: Action[] = ["read_books"];
const reviewer: Action[] = [...viewer, "approve_close"];
const owner: Action[] = [
  ...reviewer,
  "record_expense",
  "post_entries",
  "start_close",
  "answer_question",
  "invite_member",
  "change_settings",
];

export const ROLE_ACTIONS: Record<Role, readonly Action[]> = { viewer, reviewer, owner };

export function can(role: Role, action: Action): boolean {
  return ROLE_ACTIONS[role].includes(action);
}
