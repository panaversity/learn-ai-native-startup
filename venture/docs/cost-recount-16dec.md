# Cost per shop, recounted for the pilot as it runs now (16 Dec 2026)

> Recounted by the co-founder at the founder's request ("Kharcha dobara ginna ... Jo number aaye, wahi likha jayega"). The founder says her manual work costs no money ("mai manual karungi is lye koi pese nahi"); her time is shown on its own line, valued at the same Rs 400 an hour the cost model used for review (`first-price.md`, a guess), so both views are visible. Not verified by an accountant.

## What changed since Rs 575

Rs 575 assumed the product sends every reply through the WhatsApp Cloud API (Meta's fee per message). In the pilot today the founder types the entries and sends every "sahi hai?" and the night list from her own WhatsApp, so there is no Meta fee. Cloudflare, Neon and Groq are on free plans.

## One shop, one month (pilot design, measured where possible)

| Line | Rs a month | How it was worked out | Label |
| --- | --- | --- | --- |
| WhatsApp fees | 0 | sent by hand from her own number | measured (design) |
| Model calls | 0 | Groq free plan | free-plan limit, not a price |
| Runtime (Cloudflare, Neon) | 0 | free plans | free-plan limit |
| **Cash cost** | **0** | | |
| Founder's time | 1,000 | 5 min per shop a day, with the night list (the gate 4 line she approved, 16 Dec; on 15 Dec she estimated 20 min a day for all 5 shops before the list) = 2.5 hours a month, at Rs 400 an hour | her estimate × a guessed rate |
| **Full cost, her time counted** | **1,000** | | |
| Price | 500 | one shop paid PKR 500 on 16 Dec | measured (1 payment) |

**Contribution I:** +Rs 500 in cash; **−Rs 500 with her time counted.**

## What it means for gate 4 (a price that could leave a margin)

- In cash, every shop leaves Rs 500, but only because her time is unpaid and the free plans hold. Neither lasts: at 5 shops her time is about 12.5 hours a month; at 50 shops it would be about 125 hours a month (most of a full-time job).
- With her time counted, Rs 500 doesn't cover the cost. It breaks even if her time falls to about **1 hour 15 minutes per shop a month (2.5 minutes a day)**, or at a rate of **Rs 250 an hour** for her time.
- When the product sends messages through the WhatsApp Cloud API instead of her hands, Meta's fee comes back (the Rs 575 view).

**The founder's status (16 Dec): Partly** — see `idea-gate.md` section 0b.
