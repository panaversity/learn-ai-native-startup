# Growth loops and platform risk (step 45)

> Draft by the co-founder, 16 Dec 2026. Every "today" value is from our data, or "unknown". The founder reviews and changes it.

## Growth loops

| Loop | Steps | Measure that shows it turning | Today |
| --- | --- | --- | --- |
| Shop-to-shop referral (founder's "14.b") | an owner tells a neighbour, the neighbour asks, the founder onboards them | share of new shops referred by existing shops | unknown: no experiment logged yet (`channel.md`) |
| Corrections improve that shop's books | owner corrects a name, the shop's rules learn it (steps 43 and 44), fewer corrections next month | corrections per 100 entries, per shop, month on month | unknown: no release yet |
| Accountant brings clients | an accountant receives month-ready notices and asks other clients to join | shops joining through one accountant | none: no accountant yet |

**Network effects: none yet.** One shop's books never improve another's (customer records never become shared knowledge; only expert-approved, de-identified KSoR drafts could). What could create one: an accountant serving many shops through Ledger Desk.

## The platform cut-off test

| Platform | Can the product still run? | Can we still reach customers? | Revenue after 30 / 90 days | First week |
| --- | --- | --- | --- | --- |
| Meta (WhatsApp Cloud API) | the books, Claude connector and API run; the main channel stops | yes: phone numbers are in our own tracker and the founder's phone; the billing relationship is ours | unknown (no paid revenue yet) | move owners to the web or Claude connector; message them by hand |
| Claude / ChatGPT directories | yes: the connector is installed by URL, not only from a directory | yes | unaffected (none comes from there) | nothing |
| Groq (main model provider) | not tested yet: the second model must pass the evals | yes | unknown | switch `MODEL_ID` in staging and run the edge cases and golden set |

Rehearsals not done yet: switching WhatsApp off for one made-up shop in staging, and running the suite on the second model. Both are hers to run (`npm run golden` with the other model).
