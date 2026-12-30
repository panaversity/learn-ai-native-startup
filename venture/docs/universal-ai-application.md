# Ledger Desk against the five tests (step 51): draft

> Drafted by the co-founder from the code and tests. "Built and tested" means automated tests pass; "shown live" needs her screen recording.

| Test | Evidence | Status |
| --- | --- | --- |
| 1. Works where customers work (Claude and ChatGPT) | On staging, 16 to 17 Dec 2026, from the founder's screenshots ([evidence/connector](../evidence/connector/README.md)). **ChatGPT** ran 4 of 4 checks: balances, a Rs 200 entry left pending and not posted, the dashboard widget, and no other shop's data. **Claude** passed balances, the day's list, waiting entries and the other-shop refusal. Confirming in Claude goes through the per-entry link (founder's "a"): issued, opened, signed in, Haan, entry posted once (balance Rs 1,300), and the same link refused when reused. `npm run connector-eval` not run | **Passed** in both apps on staging. Not yet on production; each call takes about 4 to 13 s |
| 2. Works on its own | the WhatsApp worker with approvals by signed link (steps 18 to 20) | **Built and tested**; the pilot itself ran by hand |
| 3. One core | both faces call the same tools, door and database (`product/src/mcp/`, `product/src/channels/`) | **Built and tested** |
| 4. You own it | Cloudflare, Neon, GitHub on her accounts; model behind a swappable call; rules and case files in her database | **Passed in design**; a model switch reruns the evals |
| 5. Safe for every company, in every channel | the cross-tenant suite in CI (step 30), OAuth tokens re-checked against roles on every call | **Built and tested** |

**Plan for test 1:** her "haan staging" deploy, then add the connector in Claude and in ChatGPT with an empty Client ID, sign in, choose the shop, Allow, and ask "kis par kitna udhaar hai"; record both.
