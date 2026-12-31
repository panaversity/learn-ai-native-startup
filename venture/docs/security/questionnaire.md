# Answers for a customer's security questionnaire

**Version 1, 2026-12-25.** Questions like those most questionnaires ask, in the AI's own words. **Built** means built and tested on a computer, with made-up data. It isn't running for anybody. **Gap** means we can't say yes. Never send this without going through the gaps. Paths begin in `venture/product/` unless they say otherwise.

| # | Question | Answer | Evidence |
| --- | --- | --- | --- |
| 1 | Are you certified (SOC 2, ISO 27001)? | **No.** We prepared against SOC 2's criteria ourselves | `framework-review.md` |
| 2 | Has somebody independent tested the product? | **Gap.** Only an AI has reviewed it | `venture/docs/security-review.md`, section 4 |
| 3 | How are customers kept apart? | Built. Row-level security in the database, set from the sign-in | `migrations/001_core.sql`, `test/cross-tenant/` |
| 4 | How do people sign in? | Built. A code by email, and no passwords | `src/auth.ts:55` |
| 5 | Do you offer single sign-on, or a second factor? | **Gap.** Neither. Step 47 | |
| 6 | Are there roles? | Built. Owner, reviewer, viewer. What isn't listed is refused | `src/roles.ts:12` |
| 7 | Is access reviewed? | Built. Monthly, by the shop's owner. **Gap** for our own accounts at our suppliers | `src/access.ts:38`, `test/access/` |
| 8 | Do you log who did what? | Built. Sign-ins, roles, apps, keys, exports, deletions, our emergency stops, and each decision on the books. **Gap:** not what our staff only read | `migrations/016_who_got_in.sql`, `src/dsor/door.ts:332` |
| 9 | Can the log be changed? | Not by the product. The owner of the database could | `test/access/access.test.ts` |
| 10 | Is data encrypted on its way? | Built on our side: HTTPS only. **Gap:** checked on no deployed copy | `src/front.ts:22` |
| 11 | Is it encrypted where it is stored? | By our hosts, by what they publish. We encrypt a bank feed's secret ourselves | `subprocessors.md`, `src/platform/connections.ts:17` |
| 12 | Where is the data? | Partly. The database is in Singapore, and empty. **Gap:** no region is chosen for photos and conversations | |
| 13 | Who else gets it? | Five companies at most | `subprocessors.md` |
| 14 | Is our data used to train AI? | Not by us. Anthropic's page says not by them for business customers, unless one opts in. **The founder must read the agreement** | [Anthropic](https://privacy.claude.com/en/articles/7996866-is-my-data-used-for-model-training) |
| 15 | What does the AI get to see? | Built. What a task needs, with personal details hidden as far as a filter finds them: 86% in our test. Never photos | `docs/personal-data-flows.md`, `docs/privacy-filter-eval.md` |
| 16 | Can the AI act alone? | Built. It records an owner's small expense, only within a rule the accountant approved. A month is always signed by a person | `src/dsor/door.ts:97`, `test/door.test.ts` |
| 17 | What if a document gives the AI orders? | Built. Documents are data, and the checks are in code. Tested with a scripted model that obeys everything. **Gap:** not with a real one | `test/security/hidden-instructions.test.ts` |
| 18 | How long do you keep data? | Built. Chats, messages and feedback 90 days, the access log a year, books until the shop leaves and 90 days more. **Gap:** old chats go by a script a person runs, and no lawyer has checked the periods | `docs/deletion.md` |
| 19 | Can we get our data back, and have it deleted? | Built. Files for a spreadsheet, and a record of the deletion. **Gap:** the copy has no photos | `test/deletion.test.ts` |
| 20 | How do you keep passwords and keys? | Built. In the host's secret store, never in our code | `docs/deploy.md` |
| 21 | How do changes reach production? | Tests on each push, then a list to go through. **Gap:** one person does both | `docs/deploy.md` |
| 22 | Do you look for known weaknesses in what you use? | `npm audit` found none on 2026-12-23. **Gap:** no regular date | `venture/docs/security-review.md` |
| 23 | Do you have backups, and have you restored one? | Partly. Our database host keeps a history we can go back to. We rehearsed going back to one exact moment with made-up data, and everything was there. **Not yet with the real host** | `product/docs/restore-drill.md` |
| 24 | What is your plan for an incident? | A runbook for the five most likely ones: find, stop, fix, tell you. We can stop all work at once. **No drill with a second person yet** | `product/docs/runbook.md`, `src/ops.ts:39` |
| 25 | How fast do you tell us of a breach? | **Gap.** The draft says 72 hours. A lawyer hasn't confirmed it | `venture/docs/privacy-notice.md` |
| 26 | Who works there, and were they checked? | One founder. No checks | |
| 27 | Are you insured? | **Gap.** No | |

**What would lose a deal today, in the founder's order of 2026-12-31:** 8 (what our staff read), 23 (the restore), 2 (an outside review), then the lawyer and the single person who deploys. See `framework-review.md`.

**Our aim after a disaster** is to be back within 24 to 48 hours (the founder, 2026-12-31). It is an aim and no promise until a restore at the real host was timed.
