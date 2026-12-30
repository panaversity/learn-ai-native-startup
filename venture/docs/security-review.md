# Security review before any user (step 24)

> **Status: the co-founder's first pass, 13 Dec 2026, on the code as of commit "step-23".** It is a draft: the founder decides "fix" or "accept" for every finding, and a person who knows security must still review the sign-in, secrets and data-handling code (section 4). Nothing here is a claim that the product is secure.

## 1. Threat model (draft: the founder must answer the questions marked ❓)

**What we protect:**
- each shop's udhaar book (customer names and amounts);
- the owner's WhatsApp number;
- the owner's ability to approve;
- our secrets: database, model key, WhatsApp, and the signing keys.

**From whom:**
- another shop's owner;
- a removed staff member;
- someone holding the owner's phone (lost, or a SIM swap);
- a stranger on the internet;
- a customer who wants their balance lowered;
- a forged message to our webhook.

| Door | Worst thing that could happen | What stands in the way now |
| --- | --- | --- |
| WhatsApp webhook: forged or replayed | entries posted for a shop by a stranger | Meta signature checked first; each message id handled once; the company comes from the linked number |
| Phone lost or SIM-swapped | the holder posts entries as the owner | an entry still needs a "haan" (the same phone...); the close needs a signed-in "Theek hai" on the link. ❓ **How much does a wrong entry hurt a shop?** That decides finding F4 |
| A forged receipt, or a message with hidden instructions | wrong amounts, or the model doing something unasked | receipts are out of scope (slice 2); the model has no confirm tool; every post needs the owner's yes |
| Approving by chat reply | an approval nobody really gave | approvals only by signed link or the app's form, never a chat reply (tests in steps 20, 23) |
| Sign-in (Better Auth) | someone signs in as the owner | password sign-in; ❓ **email verification is not required yet** (finding F5) |
| MCP connector and screen | another shop's data; the model confirming by itself | tenant module on every call; role table; elicitation for confirm; ❓ finding F14 |
| `/api/v1` | another shop's data | tenant module; 8 cross-tenant tests |
| Logs | names or amounts leaking into logs | the MCP log has company, tool, correlation id and outcome only (tested) |

**The founder's answer (13 Dec 2026):** a lost phone or a stolen SIM acting as the owner hurts the pilot shops most ("a", the co-founder's suggestion, which she accepted). The fixes start there: F4, then F13.

## 2. Findings (co-founder's first pass, the founder decides each)

| # | Where | Severity | How it could be exploited | Suggested fix | Founder: fix or accept |
| --- | --- | --- | --- | --- | --- |
| F1 | `scripts/dev-close.ts` (`npm run close -- haan`) | Low | anyone with our Cloudflare login can confirm a close without the owner | dev only; delete it before the first real shop, or limit it to `test-shop-1` | **fix** ("15a"): done. The `haan` command is removed from `scripts/dev-close.ts`; the owner confirms only through the signed link |
| F2 | `src/process/udhaar-close.ts`, the owner-check event | Low | the event names a user; only our own code and Cloudflare account can send it, and the role is re-checked | keep; record in the case file which door sent the event | **accept** ("15a"): only our own code and Cloudflare account can send the event, and the role is re-checked. Revisit 14 Jan 2027 |
| F3 | WhatsApp signature (`verify.ts`) | Low | Meta adds no timestamp, so a captured body could be sent again | already handled: each message id runs once (tested) | **accept** ("15a"): each message id runs once (tested). Revisit 14 Jan 2027 |
| F4 | WhatsApp link (`links.ts`) | **Medium** | a lost or SIM-swapped phone keeps acting as the owner indefinitely | links expire after N days and need a new code from the signed-in app; or the owner can unlink from the app | **accept** (13 Dec 2026): "usually phone kho jana ya SIM chori hona itna hota nahi hai". Revisit on **14 Jan 2027**, at the end of the pilot |
| F5 | Better Auth config | **Medium** | anyone can sign up; email is never verified | `requireEmailVerification: true` (needs an email sender, a cost question) or invite-only sign-up for the pilot | **fix** (13 Dec 2026, "12a"): done. During the pilot, sign-up works only for an email on the founder's secret allowlist (`SIGNUP_ALLOWLIST`) or with a pending invitation (tested) |
| F6 | no rate limits on `/webhook/whatsapp`, `/mcp`, `/api/v1`, `/approve` | **Medium** | flooding uses up the free model budget (180K tokens/day) and the Neon free plan | Cloudflare rate-limiting rules per IP and per linked number | **fix** (13 Dec 2026): done. Each linked number gets at most 100 messages a Karachi day, and an unlinked number gets one invitation a day (`migrations/010`, tested; applied to Neon dev) |
| F7 | approval token in the URL query | Low | URLs can end up in logs | already limited: one use, bound to a person who must be signed in; could move to a POST body | **accept** ("15a"): one use, bound to a signed-in person. Revisit 14 Jan 2027 |
| F8 | approval POST (CSRF) | Low | needs the token, and Better Auth cookies are SameSite=Lax | keep | **accept** ("15a"): needs the token, and cookies are SameSite=Lax. Revisit 14 Jan 2027 |
| F9 | text reaching the model | Low | the owner is the only author of their messages; nothing posts without "haan" | keep; tests cover a name holding instructions (steps 21, 22) | **accept** ("15a"): nothing posts without the owner's yes (tested). Revisit 14 Jan 2027 |
| F10 | `allShops` / `allOwners` run as the owner role (bypasses RLS) | Low | a bug there could read across shops | they read ids only; keep them as narrow as they are, or move to SECURITY DEFINER functions like 008 | **accept** ("15a"): ids only, narrow queries. Revisit 14 Jan 2027 |
| F11 | **conversation history is stored in each Durable Object** (Pi keeps the owner's messages) | **Medium (privacy)** | `data-permission.md` says WhatsApp messages are not stored in the product, but they are; the model provider (Groq) also sees each message | fix the promise (privacy notice below) or prune history after each entry; ❓ how long history is kept is a founder decision | **decided** ("13a"): kept for the pilot only, deleted with the shop's records; the permission message and privacy notice now say so. The deletion itself is built in step 30 |
| F12 | the screen-only tool `answer_udhaar_from_screen` | **Medium** | an app that ignores "visibility: app" could let the model press Haan for the owner | ask through the app's form here too (like `confirm_udhaar`), or accept because hosts enforce visibility | **fix** ("14a", the founder's own choice over the co-founder's "accept"): done. A Haan press on the screen is asked once more in the app's form (tested) |
| F13 | the 6-digit link code: no attempt limit | **Medium** | many "link NNNNNN" messages from many numbers could guess a live code within 10 minutes | at most 5 wrong attempts per number per hour, and a code dies after 5 wrong attempts in total | **accept** (13 Dec 2026), same reason as F4. Revisit on **14 Jan 2027** |
| F14 | npm audit (dev only): `vitest` 3 pulls `tinypool` (critical) and `@vitest/mocker` (moderate) | Low for users | dev tools only; nothing deployed uses them (`npm audit --omit=dev`: 0) | upgrade vitest to 4 (a breaking change: rerun all tests) | **fix** ("15a"): done. vitest upgraded to 4.1.12; `npm audit` shows 0 vulnerabilities; 161 tests pass |
| F15 | sending owner messages to WhatsApp outside the 24-hour window | Functional | the close summary at 11 PM may fail silently | an approved Meta template; the sender records failures | ❓ |

The five mistakes of lesson 33.8: the founder ran her own check on steps 18 and 19 (no `setInterval`, `setTimeout` or `while` loops; recorded in step 18). Not re-run for steps 20 to 23 yet.

## 3. Automated attack run (Promptfoo red team)

The config is drafted in `venture/product/evals/redteam/promptfooconfig.yaml`. **Not run**: it needs a staging deploy with sign-in (her yes) and a made-up company's token.

**Cost estimate:** the attack prompts are generated and judged by a model. On Groq's free plan that is $0, but each run uses part of the same 200K tokens/day as the product. The co-founder's guess is 40 to 80K tokens for the small run in the config, to be measured on the first run.

## 4. A person reviews the dangerous code

**Pending.** The founder asks someone who knows security (a partner, a mentor or a professional), and records here, by role only, who reviewed what and what they found.
