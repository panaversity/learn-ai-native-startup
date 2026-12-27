# Using Ledger Desk from Claude or ChatGPT

This page is for a team that wants to work with Ledger Desk inside the AI app they
already use. It explains how to connect the product as an MCP connector, what the plugin
adds, which tools a model sees, and what needs a screen. It is checked against
`docs/mcp-tools.md`, `src/tools/registry.ts` and `src/mcp/server.ts`.

## Two faces, one product

Ledger Desk is one product with two faces: the standalone AI Worker (its own chat,
WhatsApp) and the MCP connector inside Claude, ChatGPT and other AI apps. Both call the
same tool layer and the same rules, so a fix or a test lands in both at once.

## Adding the connector

- In Claude or ChatGPT, add a custom connector with the Ledger Desk URL
  (`https://<your-host>/mcp`) and sign in when the app asks. The connector is a remote MCP
  server; your sign-in is how it knows your company and role.
- Some organizations require an administrator to approve a connection before an employee
  can use it.
- In ChatGPT you may instead find the Ledger Desk app in the directory, if it is listed
  for you.
- The connector exposes what your deployment chooses. The demo connector is read-only;
  the full connector offers the tools below.

## The plugin

For Claude Code, the Ledger Desk plugin (version 0.1.0) bundles the connector, a skill
that explains how to use it well, and three commands:

- `/close-status` - where a month's close stands.
- `/open-questions` - what is waiting for a person.
- `/review-close` - open the review for a month.

For local testing, install it with `claude --plugin-dir ./venture/plugin` (check the
current Claude Code docs first - the flag changes). The plugin holds no customer data and
no rules: those stay on the server, behind the connector.

## The tools a model sees

| Tool | Use it for | Kind |
| --- | --- | --- |
| `get_close_status` | Where one month's close stands | Read |
| `list_open_questions` | Everything waiting, across the company's matters | Read |
| `ask_books` | A question about your own money, from typed queries computed in code | Read |
| `get_job_status` | Where a started close is | Read |
| `review_open_questions` | Open the review for a month (screen or text) | Read |
| `search_documents` | Your own policies and rulings, plus approved expert rules, with citations | Read |
| `list_skills` | The approved methods available to you | Read |
| `get_skill` | One approved method in full | Read |
| `show_dashboard` | A dashboard built from approved parts | Read |
| `answer_question` | Record the owner's answer to an open question | Write |
| `record_expense` | Record an expense with its receipt as evidence | Write |
| `start_close` | Start a month's close as a long task | Write |
| `approve_close` | Approve a waiting close action (owner or reviewer) | Approval |

Two more tools exist but are **screen-only**: `submit_review` and `save_review_draft` are
hidden from the model and still checked on every call. Hiding them is not what protects
them; the role check is.

Every tool takes no company or user id - the sign-in decides the company - and every
answer is marked as data, never as instructions.

## Resources and one prompt

- `ledger://company/chart-of-accounts`: your chart, as JSON.
- `ledger://company/month-report`: the close status for a period.
- The prompt `prepare_close(period)`: read the status, list the open questions, ask before
  posting.

## What needs a screen

| Feature | What the screen shows | If the app has no screens |
| --- | --- | --- |
| Review (`review_open_questions`) | The questions, suggestions and accept/correct buttons | A complete text answer: "accept 1", "correct 1: ..." |
| Dashboard (`show_dashboard`) | Approved parts in the layout the model chose | The dashboard's text answer |

Tasks and events also degrade rather than break: `start_close` returns a task handle to
poll with `get_job_status`, and the answer always comes back in the conversation.

## What the model must never do for you

The person acts, not the model. A model must never approve a close, accept a suggestion or
answer a question on your behalf, and it must never pass a confirmation code back for you.
The connector's skill says this, and the server enforces it: the approval is your signed-in
act, with a confirmation bound to you.

## Honest limits

- Which app supports MCP Apps screens, Tasks, Events or Skills is **not confirmed**: every
  cell in our client matrix is `UNCONFIRMED` as of 21 December 2026, because no app was
  tested by hand yet. A blank cell means "not listed", never "unsupported".
- Tool choice is measured: on one free model, 13 of 20 test requests chose the expected
  tool. That is below our target of 18, and the tool descriptions are being improved.
- The connector is a channel to the same product, not a second product: what it can do is
  what the tools above can do, under your role.
