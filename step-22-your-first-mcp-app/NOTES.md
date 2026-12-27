# Step 22: Your First MCP App: Approve in the Chat

**Done when (drafted with my AI, confirm it is yours):** a review screen built with the standard MCP Apps API is served as a `ui://` resource from `/mcp`, every accept, correct or approve is a tool call checked on the server as the signed-in person (a hidden screen-only tool called directly by a viewer is refused), a complete text answer sits behind the screen with the same actions, customer text containing HTML or script is shown as text and never run, the payload stays under the budget, a half-finished review resumes in another client in the person's own Durable Object, and the same payload renders the worker's signed approval-link page.

## What I did (with my AI, 20 Dec 2026)

- `src/screens/review.ts`:
  - the typed payload (`period`, company display name, `canApprove`, `pendingIntentId`, items with the worker's suggestion and reason, `moreItems`, `asOf`) and a 16 KiB budget: items that would overflow are dropped and counted, never cut mid-text;
  - the per-person draft store keyed `org:<orgId>:user:<userId>` from the verified caller (no client in the key, so it resumes in Claude or ChatGPT), `saveReviewDraft` and `loadReviewDraft`;
  - `submitReview`: every accept or correct is matched against the caller's own open questions and recorded in the case file with the server-assigned origin `confirmed`, exactly once per item and answer;
  - `renderReviewScreen`: one self-contained `ui://` HTML resource with standard MCP Apps messaging only (`ui/initialize`, `ui/notifications/initialized`, `ui/notifications/tool-result`, `tools/call` through the host), the host's theme via CSS variables and `hostContext.theme`, `prefers-color-scheme`, visible `:focus-visible`, `aria-label`s, a polite status region and a one-column phone layout; every text is escaped and no `innerHTML`/`document.write` exists;
  - `renderApprovalPage`: the same payload rendered for the signed approval link, with a form instead of host messaging.
- `src/tools/registry.ts`: `review_open_questions` (screen metadata; returns the text answer plus the payload), and the screen-only tools `submit_review` and `save_review_draft` (`hiddenFromModel`, still role-checked in `callTool`).
- `src/mcp/server.ts`: `tools/list` hides screen-only tools; a tool with a screen returns `_meta: { "ui/resourceUri": ... }`; the `ui://` resource is listed and served scoped to the caller; the tool result's text content uses the tool's own text answer.
- `docs/screens.md`: the design (what the person sees, each action's tool and role, the text answer, where the data lives, theme and size), with three TO CONFIRM decisions.
- Tests in `test/screens/review.test.ts` (9): text answer behind the screen, click checked on the server (viewer refused, owner recorded as `confirmed`), hidden tool refused when called directly, HTML/script shown as text, payload budget, keyboard/focus/labels/phone layout/standard API only, `ui://` resource scoped to the caller, draft resumes in another client and is unreachable by another person, approval page from the same payload.
- `test/mcp.test.ts`: the one-registry test now compares with the model-visible tools, since screen-only tools are hidden.

## What is not proven yet

- The screen has not been rendered by a real host: no Claude or ChatGPT run, no `claude.png`, `chatgpt.png` or `text.png`.
- The standard MCP Apps messaging is written and inspected by tests on the HTML, not exercised against a host.
- **Review pass (22 Dec 2026):** `hiddenFromModel` tools (`submit_review`, `save_review_draft`) are excluded from `tools/list`, the Worker's model tools and the public API, but `callTool` / MCP `tools/call` itself does not refuse them: the screen submits them by name through the same endpoint (the review-screen test expects this). A model that knows the name could call it if a host exposed unlisted tools; separating screen-origin calls from model-origin calls needs a token and is still open.

## NEEDS HUMAN (exactly what I must do)

1. ~~Decide the three TO CONFIRM items in `docs/screens.md` (React or no build step; the budget; what the screen shows before approval) and log them in `venture/docs/decision-log.md`.~~ Decided 22 Dec 2026: no build step; 16 KiB; questions and pending intent only.
2. Deploy to staging and review a made-up company on the screen in Claude and in ChatGPT, then by text alone; save `claude.png`, `chatgpt.png` and `text.png`.
3. Practice questions; commit, tag `step-22-done`, push.

## Gilsdorf rounds

- **Round 1 (my AI's review of this step's work): 8/10.** Strong: the screen is data-driven and escaped, every click is a checked tool call, hidden tools are still guarded, the draft is per person, and the text answer is complete. Below 10: no host run and no screenshot, and the React choice is still open.

## Practice questions

Practice: 10 of 10 (1 B, 2 D, 3 C, 4 A C, 5 B, 6 A, 7 D, 8 A, 9 D, 10 C)
Missed: none

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 4: 9 of 9, Domain 5: 1 of 1).

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would decide the three TO CONFIRM items in `docs/screens.md` before building, because the React choice shapes the screen. I would deploy to staging early and render the screen in a real host, since the MCP Apps messaging is only tested against the HTML and not exercised against Claude or ChatGPT. I would also review a made-up company by text alone and save `claude.png`, `chatgpt.png` and `text.png` before calling the step done.

## Reflection

1. I learned how to build MCP Apps with interactive screens that work inside AI conversations, while keeping server-side authorization and customer data secure.
2. The hardest part was understanding how the app screen communicates with the server and verifies user permissions. I got past it by breaking the approval flow into clear steps.
3. Next, I will independently explore MCP Apps UI design, secure tool interactions, and how to make apps portable across different MCP hosts.
