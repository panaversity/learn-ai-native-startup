# The sandbox and the demo walkthrough

Drafted with my AI (22 Dec 2026). A prospect tries Ledger Desk on made-up data, with no real
customer's data anywhere near it, and I can run the same walkthrough in a meeting.

## What the sandbox is

- One company, `sandbox-demo`, with a made-up retail shop's November: ten entries and three
  review questions (a duplicate invoice, a sale with no receipt, an owner drawing booked as an
  expense).
- Its rows are seeded by `resetSandbox` in `venture/product/src/sandbox/`, and the company id is a
  constant in the code, never an input. The tests prove that a reset leaves a customer company's
  rows untouched, that a second reset is idempotent, and that every row is made up.
- It resets nightly through the Cron shell in `venture/product/deploy/sandbox.ts` once the founder
  deploys it with `"crons": ["0 3 * * *"]`. Until then it resets on demand.
- It is a separate company: the tenant wall (step 30's cross-tenant suite) applies to it like any
  other, so signing in to the sandbox never shows a real company's books.

## What a prospect sees

Sign in with the sandbox invitation (a viewer is the safest first role), then follow the script:

1. **Ask a question.** "What needs me for November?" The review screen opens with the three
   questions, each with the worker's suggestion.
2. **Accept one, correct one.** Accept the duplicate's suggestion; correct the drawing's account.
   Every click is a checked tool call, recorded as the person's act - not the model's.
3. **See the close.** "Start the November close." The task runs, the status is visible, and the
   result waits for a reviewer.
4. **Approve once.** The approval asks first, shows what it authorises, and is used once. Try it
   twice: the second try is refused.
5. **Look at the tenant wall.** Ask for another company's books: refused. The company comes from
   the sign-in, never from the message.
6. **Read the receipts.** Every answer cites the entry it came from.

## What to say, and what not to

- Say: "made-up data, reset every night", "it runs the same tools in the chat and in Claude or
  ChatGPT", "your company comes from your sign-in".
- Do not say: certified, SOC 2 compliant, enterprise-grade security, or a service level number -
  none is true yet (`venture/docs/enterprise/gap-analysis.md`, `service-levels.md`).
- If a prospect asks for a real number on uptime, the honest answer is: "one staging environment
  today; a service level proposal after a production month".

## Resetting by hand

Until the Cron is deployed, a reset is one call in the staging shell (the founder's action, never
a customer's). The result line prints the counts so I can confirm the world is complete.
