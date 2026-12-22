**Waiting on time:** the statement on a full month of December data, checked against December's bills. It needs the month to end and the providers to issue their December usage and bills, so it can't be done now. Ready **mid-January 2027** (founder's date, 20 Dec 2026). Nothing in this step is estimated or back-dated.

# Step 36 notes

**Done when** (founder, 16 Dec 2026, her words): "Kaam tab hoga hai jab har har shop ka monthly expanse aur profit sahi se calcluate ho , mera daily ka review time bhi count kia jaye, aur saare tests pass hon. iske ilawa asli bills se milana.aur NOTES mein baaqi kaam bacha hua  imaandari se likha ho."

> **Status (15 Dec 2026): started early, at the founder's request, before steps 31 to 35 and the MVP verdict.** The window is her choice: 2 to 3 days (decision log, 15 Dec), to be updated with December's real figures around 2 Jan 2027.

## What exists

- `venture/product/reports/contribution.ts`, with tests written first and seen failing ("Cannot find module"), then 5 of 5 passing: Contribution I and II per shop and per worker, in exact PKR (paisa), platform cost split by share of jobs, a negative contribution shown as it is.

## Honest gaps (before it can be run on the pilot)

- **The pilot is run by hand.** Owners send entries to the founder's WhatsApp and the counts are in `venture/evidence/pilots/log.md`. So the product's `usage_events` table has no pilot rows. For now, the statement can only be built from the founder-reported counts, which is weaker than usage rows.
- `usage_events` has no `worker` or runtime column. The worker comes from `kind` (entry, answer → udhaar; close → close), and runtime is Rs 0 on Cloudflare's free plan.
- ~~Revenue is Rs 0 (no shop has paid; the 5 agreements are conditional). Every contribution will be negative, and that is the honest result.~~ **Corrected 17 Dec 2026 by the co-founder:** this line was written on 15 Dec and went stale. Shop A paid PKR 500 on 16 Dec, 01:50 Karachi (`venture/evidence/payments/payments.md`, redacted screenshot, founder-reported). The statement in `venture/docs/unit-economics.md` already counts it: revenue Rs 500, Contribution I Rs 0 with her time at Rs 200 an hour (+Rs 500 in cash). The other 4 shops have paid nothing; their contribution stays negative. One early payment from a shop that came through the founder and partner may be a favour; a second month's payment is the stronger test.
- Review minutes: the founder's own time per shop, which she has to measure or estimate and label as such.
- The bills (Cloudflare, Neon, Groq) are likely Rs 0 on free plans. They still have to be downloaded and checked, not assumed.

## Inputs from the founder (15 Dec 2026)

- **Review time:** 20 minutes a day for all 5 shops together ("5 per mila kar"), so about 4 minutes per shop. Founder-reported, not stated as measured.
- **Bills:** Cloudflare, Neon and Groq stay on free plans (her rule, "ye mjhe sub free me chahye"). The December bill is expected to be Rs 0 for each, **still to be confirmed from the dashboards**.

## Practice questions

**Score: 8 of 10.** Wrong: Q2 (Domain 7), Q3 (Domain 7). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.

## Reconciliation with the providers' bills (16 Dec 2026)

| Provider | What the founder's screenshot shows | December bill | Matches the statement's Rs 0? |
| --- | --- | --- | --- |
| Cloudflare | [Billing page](bills/cloudflare-billing-2026-12.png): **Workers Free, active**; "No payment method on file" | $0 (no way to charge) | Yes |
| Neon | [Change plan page](bills/neon-plan-2026-12.png): **Free is the current plan** ($0 a month, 100 compute hours and 1 GB included). This is the plan page, not a usage page, so it is weaker evidence. Checked by the co-founder through the Neon connection: the `ledger-desk` project had used about **2.2 compute hours** (7,924 s active) by 15 Dec, of the 100 included | $0 | Yes |
| Groq | [Billing page](bills/groq-plan-2026-12.png): **Free is the current plan**, $0 (plan page, not usage; the earlier screenshot of a different service, with personal details, was not saved) | $0 | Yes |

**No difference over five percent:** all three providers are on free plans with no payment method or paid plan, matching the statement's Rs 0 cash cost for December. Weakness: Neon and Groq show plan pages, not usage pages.

## Reflection *(yours, three lines, your own words)*

> Added as a scaffold by the co-founder, 17 Dec 2026: the three lines are the founder's.

- **What I learned** (founder, 17 Dec 2026, her words): Mujhe samajh aaya ke business ki actual performance sirf customers ki tadaad se nahi, balkay revenue aur expenses se pata chalti hai. Jab revenue zero ho aur har dukaan par cost aa rahi ho, to business abhi profitable nahi hai.
- **What was hard, and how I got past it** (founder, 17 Dec 2026, her words): Apne waqt ki value Rs 200 per hour rakhna aur har dukaan ka review cost calculate karna thora challenging tha. Bills verify karte waqt bhi mujhe sirf free-plan screenshots par depend karna pada, actual usage ka complete proof available nahi tha.
- **What I will learn next on my own** (founder, 17 Dec 2026, her words): 2 January ko main December ke actual numbers check karungi aur dekhungi ke paying customers aane ke baad per-shop contribution kab positive hoti hai aur business apni cost cover karna kab start karta hai.
