# Unit economics (step 36): draft, 16 Dec 2026

> Drafted by the co-founder from `cost-recount-16dec.md`, the pilot log and the bills in `step-36-know-your-numbers/bills/`. **Not a full pilot month yet:** the pilot ran 11 to 16 Dec, so every monthly number below is a projection from days, and says so. Five shops is a very small number. Not checked by an accountant.

## The statement for one shop (projected month, pilot design)

| Line | Rs | Source | How sure |
| --- | --- | --- | --- |
| Revenue | 500 | 1 of 5 shops paid Rs 500 on 16 Dec (`evidence/payments/payments.md`) | measured, 1 payment |
| Model cost | 0 | Groq free plan | free-plan limit, not a price |
| Runtime | 0 | Cloudflare and Neon free plans; bills show $0 | measured (bills) |
| Review time (the founder) | 500 | 5 min a day at **Rs 200 an hour** (her estimate × her own value of her time; was Rs 400 until 17 Dec, see below) | estimate |
| **Contribution I** | **0** (or **+500** in cash) | | |
| Platform share | 0 | free plans | measured |
| **Contribution II** | **0** | | |

**The biggest line** is the founder's own review time. What would shrink it: the worker posting the night list and the "sahi hai?" messages itself (WhatsApp Cloud API, debt D4), which brings Meta's message fee back; and fewer corrections (11 of 13 entries confirmed on the first "haan" on 16 Dec).

## Price floor (from `reports/sensitivity.ts` with 150 entries a month at 1 minute each, at today's costs with her time counted)

- At Rs 200 an hour (from 17 Dec): 50% margin **Rs 1,000** a month; 70% margin **Rs 1,666.67** a month. (At Rs 400 an hour they were Rs 2,000 and Rs 3,333.34.)
- At Rs 500, the margin is only positive if her time per shop falls below about 5 minutes a day, or isn't counted.

## Sensitivity (one change at a time)

To fill from `reports/sensitivity.ts` once a full month of usage rows exists (from mid-January 2027): review rate 100% to 20%; a paid model at Groq's listed price; context length halved.

## CAC, LTV, payback

| Measure | Value | How it was worked out | How sure |
| --- | --- | --- | --- |
| CAC | ⏳ | (her hours reaching the 5 shops × her rate) ÷ shops won; **needs her hours** | — |
| LTV | ⏳ | Rs 500 × months a shop stays; no shop has stayed a month yet | unknown |
| Payback | ⏳ | CAC ÷ monthly contribution; contribution is negative with her time counted | — |

**Honest summary:** in cash the business makes Rs 500 per paying shop; with her time counted at Rs 200 an hour it breaks even (at Rs 400 it lost Rs 500). The step's own prerequisite (a month of pilot use) is met around mid-January 2027; this file is updated then.

## The hourly rate changed on 17 Dec 2026

The founder lowered the value of her own time from Rs 400 to **Rs 200 an hour**: "mere waqt ki keeta 200 ki hai maine" (17 Dec 2026, 14:50 UTC); earlier the same day: "200 islye k shurur me kam pese rakh kar product ko familier kia jai jab logo ko pasand again or sahi chale then rate brha denge". Who decided: the founder. **Co-founder's note, for honesty:** the first reason she gave ("keep it low at first so people get familiar, then raise it") is a reason about the **customer's price**, not about what her hour is worth; her later words state Rs 200 as her own valuation. Both rates are a guess, not measured. The change alone moves contribution from −Rs 500 to Rs 0 a shop, so any reader should see both numbers. Dated documents written before 17 Dec (the Idea gate, the cost recount) keep Rs 400 as they were.
