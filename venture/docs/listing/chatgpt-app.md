# Listing package: ChatGPT app (draft)

Rules read by the co-founder on **16 Dec 2026** from [OpenAI plugin guidelines](https://developers.openai.com/plugins/plugin-guidelines) and [App submission guidelines](https://developers.openai.com/apps-sdk/app-submission-guidelines). **The founder re-reads them on the day she submits.**

## Listing text (draft)

Same as the Claude listing, with **no price, plan or trial in any description** (OpenAI's rule).

## Checklist

| Rule | Status |
| --- | --- |
| Submitted by a verified individual or organization | To do: her identity verification in the OpenAI Platform dashboard |
| Support contact | To do: a support email that is not a personal address in the repo |
| Published privacy policy (data, purposes, recipients, retention, controls) | Draft exists (step 33); publish it |
| Collect only what is needed; no card data, government IDs or credentials | Met: names of customers and amounts only; CNIC-shaped text is refused in rules and feedback |
| Demo account with sample data; no sign-up or unreachable 2FA | To do: the same made-up "Review Shop"; our sign-in has no 2FA yet (a chosen gap), so nothing blocks reviewers |
| `readOnlyHint`, `destructiveHint`, `openWorldHint` explicit on every tool | Met, tested |
| Not a trial or demo app; works on desktop and mobile | Screens are phone-width tested; to check in the ChatGPT mobile app |
| No ads, no upsell, no selling digital subscriptions inside ChatGPT | Met: payment is outside ChatGPT (JazzCash/Easypaisa, step 37) |
| Sign-in by OAuth (ChatGPT apps connect to an authenticated MCP server through OAuth with dynamic client registration) | Built 16 Dec (same Better Auth MCP plugin as the Claude connector); tested in `test/auth/oauth-flow.test.ts`, not yet against ChatGPT itself |
| Financial services: no money transfers, no exploitative lending | Met, but **explain clearly** in the submission that "udhaar" is the shop's own record of goods given on credit, not a loan product. A reviewer may otherwise read "credit" as lending |
| UI: content security policy limited to what is needed | Met: screens load nothing from the network |

Tenant isolation: as for Claude, a made-up shop only.
