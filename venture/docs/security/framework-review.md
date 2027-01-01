# Our product against SOC 2's security criteria

**Version 1, 2026-12-25. This is preparation by an AI. It isn't a certification, an audit or a legal opinion, and CloseBook has none of these.** The criteria are in our own words, from summaries: the official text, from the [AICPA](https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2), wasn't read. A qualified person must check each line before anybody relies on it.

## Why SOC 2

**The founder decided on 2026-12-31: SOC 2's criteria are our own checklist, and we claim nothing.** Five shop owners have been interviewed, but not about security, and no buyer has asked us anything. So paying for a certificate now would be too early.

- **SOC 2's criteria** ask about access, logging, change and recovery, and don't depend on a country. The map below was there already.
- **ISO 27001** is known everywhere, but it needs a formal management system and an audit. Too heavy for a pilot.
- **Pakistan's data-protection law** can't be the framework yet. The bill hasn't passed Parliament, by [web sources read through a search on 2026-12-31](https://practiceguides.chambers.com/practice-guides/data-protection-privacy-2026/pakistan). The records of Parliament weren't checked, and other laws there may apply already: a question for the lawyer.

We look again when a buyer asks for ISO 27001, or when that law passes.

**Where a shop's country has a data-protection law, it applies whether anybody asks or not.** It isn't a choice between frameworks. In the EU that is the [GDPR](https://commission.europa.eu/law/law-topic/data-protection_en). A lawyer does that review for Pakistan, our first market.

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

The founder ranked the first five on 2026-12-31, by how many customers each would cost. **Rank isn't the date:** all of 1 to 4 come before any real data.

| # | Gap | The founder's reason | Who | Until |
| --- | --- | --- | --- | --- |
| 1 | No record of what our own team reads in the database | An accountant's first question is who looks at their clients' books | the AI builds, the founder checks what Neon offers | before the pilot |
| 2 | A restore was never tried at the real host | Losing the data would end us | the founder, on Neon: `product/docs/restore-drill.md` | before the pilot |
| 3 | No outside person has reviewed the security | A gap in trust that answers and controls can soften | the founder finds them: step 24 | before any real data |
| 4 | No lawyer has read the notice and the terms | A legal risk. The founder thinks a pilot could run with a draft and a warning. **Our own rule in `../pilot-offer.md` says no real data before a lawyer has read them, and that rule stands** | the founder, with a lawyer | before any real data |
| 5 | The founder alone approves each deploy | An inner control that a buyer doesn't see | the founder | when there is a second person |
| 6 | Two-step sign-in at our suppliers, and a look at who has access every three months | *(the AI's)* | the founder | when the accounts are used for real data |
| 7 | The accountant's contract, signed | *(the AI's)* | the founder | before the first signed month |
| 8 | An audit | *(the AI's)* | nobody | when a customer we want asks for one, and pays enough |
