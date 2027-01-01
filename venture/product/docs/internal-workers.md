# Our own company's workers

**A draft by the AI, 2026-12-25. The step asks the founder to write these contracts.** Change what you disagree with. A test compares the names and times here with the code.

Our company is a tenant like any shop. Its two workers are signed in to it, so the database shows them no shop's rows.

## The contracts

| | `triager` 1 | `renewer` 1 |
| --- | --- | --- |
| Job | Sorts a customer's report by `venture/docs/operations/bug-triage.md` | Sees that a trial, or the days after a failed payment, end within 14 days |
| Is given | the kind and the masked text of one report, by our code | a shop's ID and a date, by our code |
| Model | the cheapest, activity `triage` | none, it is code like the `closer` |
| May | `sort_report`, `file_ticket` | `file_ticket` |
| Does alone | puts S3 and S4 on the desk for Monday | nothing that a shop would notice |
| Hands over | S1, S2, and what it couldn't sort | every one |
| Never | answers a shop, changes a level later, stops or starts anything | writes to a shop, changes a plan, a price or a date |

Everything else is refused at the door and written in the audit.

## Whom they call

| Level | Role | Within |
| --- | --- | --- |
| S1 | `owner` | 1 h |
| S2 | `owner` | 4 h |
| renewal | `owner` | 72 h |

The person gets a message at once. "In hand" means that they pressed **I have it** on `/desk`. If nobody did in time, the alarm `late_ticket` rings: `docs/runbook.md`, chapter 6. **These are clock hours, also at night. With one founder nobody can promise that, so the times are our own aim and never a promise.**

- **A model may make a report more urgent, never less.** Code looks for words about another shop, or a missing yes. It misses many ways to say it.
- **If the worker is paused, down or talks nonsense,** a person is called as for S2.
- **The desk holds IDs and our own words.** What the customer wrote stays in their shop: `npm run feedback`. When a shop is deleted, its reports go, and the desk keeps only the ID.

## Switch it on

1. Open our own company on the site like a shop. Don't mark it as counted.
2. Put its ID in `OUR_COMPANY` in `cloudflare.config.ts`. Empty means that nothing of this runs.
3. Invite a second `owner`, or a week away can't work.

**Not known yet:** how well the model sorts. That needs thirty real reports, sorted by a person first.
