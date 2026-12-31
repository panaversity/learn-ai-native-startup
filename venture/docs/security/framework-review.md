# Our product against SOC 2's security criteria

**Version 1, 2026-12-25. This is preparation by an AI. It isn't a certification, an audit or a legal opinion, and CloseBook has none of these.** The criteria are in our own words, from summaries: the official text, from the [AICPA](https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2), wasn't read. A qualified person must check each line before anybody relies on it.

## Why SOC 2, for now

**We have no evidence.** Five shop owners have been interviewed, but not about security, and no buyer has asked us anything. This is the AI's choice, for the founder to change:

- **It doesn't depend on a country,** and we haven't chosen one.
- It asks about access, change and recovery. Those are what an accountant who signs would want to know.
- A shop with one to three branches will probably never ask for a report. **Its outside bookkeeper or accountant may.** So we map to it, and buy no audit.

**The data-protection law of the shop's country applies whether anybody asks or not.** It isn't a choice between frameworks. In the EU that is the [GDPR](https://commission.europa.eu/law/law-topic/data-protection_en). A lawyer does that review once the country is known.

## The map

"Met" means built and tested on this computer. **Nothing runs in the cloud yet, and an auditor wants to see a control work for months.**

| Criterion, in our words | Where we meet it | State |
| --- | --- | --- |
| CC1, CC2: people know their duties, and rules are written down | `venture/CLAUDE.md`, `venture/docs/review-contract.md` | **Gap.** One founder, no second person, and an unsigned contract |
| CC3: risks are found and weighed | `venture/docs/security-review.md`, sections 1 to 3 | Partly. The founder hasn't accepted the risks |
| CC4: somebody checks that controls work | Tests on every push: `.github/workflows/` | Partly. No outside reviewer yet |
| CC6.1: only the right people reach data | Company from the sign-in `src/tenant.ts`, walls in the database `migrations/001_core.sql`, roles `src/roles.ts:12` | Met |
| CC6.1: secrets are kept safe | Keys as hashes `src/platform/keys.ts:15`, a connection's secret encrypted `src/platform/connections.ts:17` | Met |
| CC6.2: access is given and ended | Invitation by email, removal at once `src/pages.ts:81` | Met |
| CC6.2, CC6.3: access is looked at again | A monthly question to the owner `src/access.ts:38` | Met for customers. **Gap** for our own access to Cloudflare, Neon and GitHub |
| CC6.3: whoever prepares doesn't approve | Another person signs `src/dsor/door.ts:97` | Met for customers. **Gap** for us: the founder approves their own deploys |
| CC6.6: outsiders are kept out | Signatures, limits, no open sign-in routes `src/auth.ts:38` | Met, and never attacked by a person |
| CC6.7: data is protected on its way and when stored | HTTPS only `src/front.ts:22`, and the hosts' own encryption | Partly. Checked on no deployed copy |
| CC6.8: no harmful software | Locked versions, `npm audit`, GitHub Actions by commit | Partly |
| CC7.1: weaknesses are looked for | `npm audit`, and the step 24 review | Partly. No regular date |
| CC7.2: something odd is noticed | The access log `migrations/016_who_got_in.sql`, the door's audit `migrations/001_core.sql`, alarms `src/alerts.ts` | Partly. Trouble a customer would feel rings. Odd sign-ins don't |
| CC7.3 to CC7.5: we answer, and recover | A stop switch `src/ops.ts:39`, `product/docs/runbook.md`, `product/docs/restore-drill.md` | Partly. A plan, and a restore rehearsed with made-up data. No drill with people, and none with Neon |
| CC8.1: changes are checked before they go live | Tests, `product/docs/deploy.md`, `npm run check:deploy` | Partly. No second person |
| CC9.2: suppliers are looked at | `subprocessors.md` | Partly. Their terms weren't read in full |
| Confidentiality: data is deleted when its time is over | Deletion `src/deletion/`, periods `src/retention.ts` | Built, and the periods are decided. **Gap:** old chats need a person to run a script |
| Privacy | `privacy-filter-eval.md`, `venture/docs/privacy-notice.md` | **Gap.** The notice has empty brackets, and the filter misses one name in four |

## What to fix, in this order

The order is the AI's guess of what would lose a customer first.

| # | Gap | Who | Until |
| --- | --- | --- | --- |
| 1 | A person who isn't the author reviews the code | the founder finds them | before any real data |
| 2 | Periods for each kind of data, the privacy notice, and the law of the shop's country | the founder, with a lawyer | before any real data |
| 3 | Alerts, a restore that was really tried, and a practised plan for bad days | the AI builds, the founder practises | step 35 |
| 4 | Two-step sign-in on Cloudflare, Neon, GitHub, Anthropic and the mailbox, and a look at who has access every three months | the founder | when the accounts exist |
| 5 | The accountant's contract, signed | the founder | before the first signed month |
| 6 | A second person who approves a deploy to production | the founder | when there is one |
| 7 | An audit | nobody | when a customer we want asks for one, and pays enough |
