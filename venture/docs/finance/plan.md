# Financial plan (step 49): draft, 16 Dec 2026

> Drafted by the co-founder. Model: `product/reports/financial-model.ts` (tests `product/test/reports/financial-model.test.ts`). **Every assumption is labelled measured or assumed.** Only two inputs are measured today: 1 paying shop, and Rs 500 as the price it paid. The rest are the founder's to set; the co-founder's placeholders are marked ⏳ and must be replaced before this plan is defended.

## Assumptions

| Input | Value | Source | Note |
| --- | --- | --- | --- |
| Paying shops at the start (Jan 2027) | 1 | **measured** | `evidence/payments/payments.md` (16 Dec) |
| Price per shop per month | Rs 500 | **measured** | the one payment; a pilot price (`pricing.md`) |
| Variable cost per shop per month (model + runtime + her review) | Rs 1,500 | assumed | her review: "15 min" a day per shop (20 Dec; her "andaza", an estimate, not measured; she adds it "bht less ho skta hai roz k 5 min") × 30 days × Rs 200 an hour; model and runtime Rs 0 on free plans |
| New shops per month | 1 / 3 / 5 (slow / expected / fast) | assumed | her "andaza" for each, 20 Dec 2026 |
| Monthly churn | 10% / 5% / 2% (slow / expected / fast) | assumed | her "andaza" for each, 20 Dec 2026; no shop has stayed a month yet |
| Fixed costs per month | Rs 0 | assumed | her "0 kharcha" (20 Dec): hosting and tools on free plans, no founder pay, the partner's time not paid |
| Starting cash | Rs 0 in the model | assumed | her words: "dekhungi k kitni need hai utna paisa laga dungi"; modelled as 0 |

## What the model says (run 20 Dec 2026, Jan to Dec 2027, `reports/financial-model.ts`)

**Her time counted (Rs 1,500 a shop):** each shop earns Rs 500 and costs Rs 1,500 of her review time, so **each shop loses Rs 1,000 a month** and there is no break-even: more shops means more loss.

| Scenario | New shops a month | Churn | Shops at month 12 | Month 12 result | 12 months in all |
| --- | --- | --- | --- | --- | --- |
| Slow | 1 | 10% | 1 | − Rs 1,000 | − Rs 12,000 |
| Expected | 3 | 5% | 22 | − Rs 22,000 | − Rs 143,000 |
| Fast | 5 | 2% | 45 | − Rs 45,000 | − Rs 276,000 |

**In cash only (her time not paid):** fixed costs are Rs 0 and nothing else is spent, so the business never runs out of cash. It brings in Rs 6,000 (slow), Rs 71,500 (expected) or Rs 138,000 (fast) over the year. The "loss" above is her hours, not rupees out of pocket: 22 shops at 15 minutes each is about 5.5 hours of review every day.

**What would change it:** review time under **5 minutes a day a shop** (the point where Rs 1,500 becomes Rs 500), or a price above Rs 1,500. Her decision (20 Dec): first (c), keep the price for now ("c abhi aese hi rehne dain jab cleint fixed hojainge then price update kardiange"); then changed to (b), "review ka waqt 5 minute tak laana". At 5 minutes each shop breaks even (Rs 500 against Rs 500); profit needs less than 5 minutes or a higher price. The slow scenario sits at 1 shop because the model rounds shops down each month (1 × 90% = 0, plus 1 new).

## Earning routes and timing

| Route | When | Evidence |
| --- | --- | --- |
| Monthly subscription per shop (Rs 500) | now | 1 payment |
| Accountant setup or review fee (QuickBooks export) | after an accountant signs the rules | none |
| Per-result pricing (per month closed) | not before 3 months of retention | none |

## Bootstrap or raise

**Bootstrap** (decision log, 16 Dec 2026: "Co-founder's suggestion I accepted", "20.a"). Reason: costs are near zero on free plans. **What would change it:** growth that needs money revenue can't give, such as paid WhatsApp numbers and message fees for many shops, or a paid reviewer. See `raising.md`.
