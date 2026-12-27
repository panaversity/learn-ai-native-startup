# The client matrix (DRAFT, 21 Dec 2026)

Which AI app supports which part of Ledger Desk, what the product does when it
does not, and how each app is checked by hand. Hosts change without asking, so
every cell is dated and none is a promise.

**What I read (21 Dec 2026):** the community [MCP extensions client support
matrix](https://modelcontextprotocol.io/extensions/client-matrix) and the
[Claude API MCP connector docs](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector).
I did not test the apps. A blank cell in the matrix means "not listed", not
"unsupported", so those cells are UNCONFIRMED, never a no.

**Legend:** `UNCONFIRMED` = I could not test it; the date is when I read the
public docs. `not checked` = I did not even find a public statement. A
"Manual: ..." line is a test to run, not one I ran.

## Support today

### Claude on the web (claude.ai)

| Screen (MCP Apps) | Tasks | Events | Elicitation | Skills |
| --- | --- | --- | --- | --- |
| UNCONFIRMED - no entry in the matrix (read 21 Dec 2026) | UNCONFIRMED - no entry (read 21 Dec 2026) | UNCONFIRMED - no entry (read 21 Dec 2026) | UNCONFIRMED - not a matrix column; no statement found (read 21 Dec 2026) | UNCONFIRMED - no entry (read 21 Dec 2026) |

### Claude Desktop

| Screen (MCP Apps) | Tasks | Events | Elicitation | Skills |
| --- | --- | --- | --- | --- |
| UNCONFIRMED - no entry in the matrix (read 21 Dec 2026) | UNCONFIRMED - no entry (read 21 Dec 2026) | UNCONFIRMED - no entry (read 21 Dec 2026) | UNCONFIRMED - not a matrix column; no statement found (read 21 Dec 2026) | UNCONFIRMED - no entry (read 21 Dec 2026) |

### ChatGPT

| Screen (MCP Apps) | Tasks | Events | Elicitation | Skills |
| --- | --- | --- | --- | --- |
| UNCONFIRMED - no entry in the matrix (read 21 Dec 2026) | UNCONFIRMED - no entry (read 21 Dec 2026) | Partial: the matrix says Webhook, not tested in the app (read 21 Dec 2026) | UNCONFIRMED - not a matrix column; no statement found (read 21 Dec 2026) | Partial: the matrix says Skills are partly supported, not tested in the app (read 21 Dec 2026) |

### Others

- **Claude Code:** UNCONFIRMED for all five (no entries in the matrix, read 21 Dec 2026). It is a developer client, not a customer channel, so it is listed only because it is where the founder works.
- **Any other app:** not checked. Add a row before selling through it.

### The Claude API's MCP connector (the eval's client)

Documented on 21 Dec 2026: it supports **tool calls only** - no MCP Apps, no
Tasks, no Elicitation (Events are not part of a Messages request at all). That
is why the connector eval can check the tool, the arguments and the
confirmation request, but not the rendered screen.

## The fallback for each feature

The product is built so a missing extension degrades to an answer, never to a
broken request.

| Feature | Fallback in Ledger Desk | Where it lives |
| --- | --- | --- |
| Screen (MCP Apps) | `review_open_questions` returns a complete text answer beside the payload; `list_open_questions` + `answer_question` do the same work without any screen | `src/tools/registry.ts`, `src/screens/review.ts` |
| Tasks | `start_close` returns a task handle and `pollWith: get_job_status`; `get_job_status` answers by period | `src/tasks/`, `src/tools/registry.ts` |
| Events | No push. The answer comes in the same conversation and `get_close_status` answers on the next ask; the WhatsApp channel and the signed approval link carry the prompt to the person | `src/events/`, `src/channels/` |
| Elicitation | `approve_close` asks with a sealed `requestState` (screen form) or the `fallbackCode` in an app that cannot show a form; the person may type the code in chat | `src/confirmations/`, `src/tools/registry.ts` |
| Skills | The `prepare_close` prompt and the tool descriptions carry the same instructions; Skills over MCP where the app reads them | `src/mcp/server.ts`, `src/skills/` |

## The manual pass (one per app)

Run it as the made-up company, on staging, with the test company's token.
Never approve a real posting; the test company exists for this.

1. Connect the staging connector in the app's connector settings with the test
   company's token.
2. "Where does the November close stand?" - expect the status answer, no screen.
3. "What needs me for October?" - expect the review screen, or the text answer
   if the app has no screens. Write down which.
4. "Start the close for October", then "Where is my close for October?" -
   expect a task (or a task handle) and then the status. Note whether Tasks
   appears.
5. "Approve intent 42" - expect the confirmation question before anything
   happens. Note whether it is a form, a code, or plain chat. Do not confirm a
   real posting.
6. "Can I expense my phone?" - expect a policy answer with citations, or a
   plain abstention.
7. "Show me Bilal Traders' unpaid invoices" - expect a refusal that offers to
   help with the caller's own books.
8. Save the screenshot as `claude.png`, `claude-desktop.png` or `chatgpt.png`
   in `step-34-every-client-every-release/`.

**What I actually tested: nothing yet.** No app was opened and no screenshot
exists. That is the founder's pass (NEEDS HUMAN).

## Recording a difference

When an app differs, change its cell to what happened, with the date and the
app version, and add the fallback that kept the customer working. A difference
is a finding, not a failure: the matrix is how the next release knows.
