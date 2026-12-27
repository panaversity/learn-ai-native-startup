# Roles and permissions

This page is for owners deciding who gets which role, and for anyone who wonders why a
button did not work. It comes from the one role table in the product's code
(`src/core/roles.ts`), which every check reads - the API, the tools, the MCP connector and
the close workflow - so a rule cannot differ from one channel to another.

## The three roles

- **Owner:** runs the company. Everything a reviewer and a viewer can do, plus recording
  and posting, starting closes, answering questions, inviting people and changing
  settings.
- **Reviewer:** reads the books and approves a close. Nothing more.
- **Viewer:** reads the books only.

A person has one role per company. The same person can be an owner of one company and a
viewer of another, and the active company in the session decides which applies.

## The one table

| Action | What it lets you do | Viewer | Reviewer | Owner |
| --- | --- | --- | --- | --- |
| `read_books` | Read the books, the close status, the open questions, documents, skills and the dashboard | yes | yes | yes |
| `approve_close` | Approve a pending close action | no | yes | yes |
| `record_expense` | Record an expense through the governed door | no | no | yes |
| `post_entries` | Post entries through the governed door | no | no | yes |
| `start_close` | Start a month's close | no | no | yes |
| `answer_question` | Answer the worker's questions and submit a review | no | no | yes |
| `invite_member` | Invite people to the company | no | no | yes |
| `change_settings` | Change company settings, issue and revoke API keys | no | no | yes |

## What that looks like day to day

- A **viewer** can open the review screen and read it, and can ask the worker questions
  about the books. They cannot submit answers or approve.
- A **reviewer** can do everything a viewer can, and can approve a close. They cannot
  record expenses or change settings.
- An **owner** can do everything, including inviting the team and managing API keys.

## Two rules people miss

- **Owner-only lines.** When a non-owner asks a question answered by `ask_books`, payroll
  lines are hidden - and the total leaves them out too - with a note saying how many were
  hidden. An owner sees them.
- **Only a person approves.** No worker's contract includes `approve_close`. An owner or
  reviewer approves with a sealed confirmation that is bound to the company, the person,
  the tool, the arguments and an expiry, and can be claimed once.

## Where the check happens

- Every tool call goes through one place (`callTool`), which checks the role from the
  table before anything runs.
- The governed door re-checks your role against the database on every action, so a
  changed or removed role applies at once - even for a request already in flight.
- API keys add a second limit: a key carries scopes, and its role is checked again on
  every call. Our policy is that an owner's key may carry any action, a reviewer's
  reading and approving, a viewer's reading only.
- Hiding a button, or a tool from the model, is not protection. Every call is checked in
  code as the signed-in person, and a viewer calling a hidden tool directly is refused.

## Changing a role

The owner manages members through Better Auth's organization plugin: inviting, removing
and changing roles. The product's role table also names an `invite_member` action, but
membership changes are Better Auth's job - there is no separate invitation tool in the
worker today.

## What a role never changes

Everyone sees only their own company's data. Every record is stored under the company's
tenant key with forced row-level security, and the company always comes from the sign-in -
never from a message, a document or the model. No role can name another company in a tool
input, because no tool input has a company id at all.
