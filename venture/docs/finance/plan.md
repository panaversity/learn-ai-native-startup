# Financial plan (step 49): draft, 16 Dec 2026

> Drafted by the co-founder. Model: `product/reports/financial-model.ts` (tests `product/test/reports/financial-model.test.ts`). **Every assumption is labelled measured or assumed.** Only two inputs are measured today: 1 paying shop, and Rs 500 as the price it paid. The rest are the founder's to set; the co-founder's placeholders are marked ⏳ and must be replaced before this plan is defended.

## Assumptions

| Input | Value | Source | Note |
| --- | --- | --- | --- |
| Paying shops at the start (Jan 2027) | 1 | **measured** | `evidence/payments/payments.md` (16 Dec) |
| Price per shop per month | Rs 500 | **measured** | the one payment; a pilot price (`pricing.md`) |
| Variable cost per shop per month (model + runtime + her review) | ⏳ Rs 500 | assumed | `unit-economics.md`: model and runtime Rs 0 on free plans; her review time Rs 500 (5 min a day × Rs 200/h; Rs 400/h until 17 Dec, her change) |
| New shops per month | open | assumed | **kept open by the founder until there are clients** ("2", 16 Dec); no channel has a measured rate yet |
| Monthly churn | ⏳ | assumed | no shop has stayed a month yet |
| Fixed costs per month | ⏳ | assumed | hosting Rs 0 (free plans), tools Rs 0, the expert's review time ⏳, founders' pay ⏳ |
| Starting cash | ⏳ | assumed | her own |

## What the model already says, whatever the growth number

- **With her review time counted, each shop loses Rs 500 a month** (500 − 1,000), so `breakEvenShops` is **none**: more shops means more loss. Break-even needs her minutes per shop to fall (the worker sending the "sahi hai?" itself) or a higher price (`unit-economics.md`: Rs 2,000 for a 50% margin).
- **In cash only** (her time not paid), each shop adds Rs 500, and fixed cash costs are Rs 0 on free plans: the business doesn't burn cash, it burns her hours.

## Three scenarios (to run once she sets the ⏳ inputs)

| Scenario | New shops a month | Churn | Price | Runway | Shops at month 12 |
| --- | --- | --- | --- | --- | --- |
| Slow | ⏳ | ⏳ | Rs 500 | ⏳ | ⏳ |
| Expected | ⏳ | ⏳ | Rs 500 | ⏳ | ⏳ |
| Fast | ⏳ | ⏳ | ⏳ | ⏳ | ⏳ |

## Earning routes and timing

| Route | When | Evidence |
| --- | --- | --- |
| Monthly subscription per shop (Rs 500) | now | 1 payment |
| Accountant setup or review fee (QuickBooks export) | after an accountant signs the rules | none |
| Per-result pricing (per month closed) | not before 3 months of retention | none |

## Bootstrap or raise

**Bootstrap** (decision log, 16 Dec 2026: "Co-founder's suggestion I accepted", "20.a"). Reason: costs are near zero on free plans. **What would change it:** growth that needs money revenue can't give, such as paid WhatsApp numbers and message fees for many shops, or a paid reviewer. See `raising.md`.
