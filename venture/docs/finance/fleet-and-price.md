# Fleet and price (step 49): draft, 16 Dec 2026

> Drafted by the co-founder from the product as built. Book reference: Part IV, Chapter 37, sections 37.6 (pricing a fleet) and 37.7 (build or rent). Costs are from the bills and the free-plan limits, labelled.

## The fleet

| Worker | Job | Model | Cost per month today | Source |
| --- | --- | --- | --- | --- |
| The shop worker (Pi Durable, one per conversation) | reads an udhaar message, proposes the entry, asks "sahi hai?" | Groq free plan (`MODEL_ID`) | Rs 0 | measured (bills) |
| Dream (weekly, step 43) | proposes lessons from a shop's own corrections | llama-3.1-8b proposer, llama-3.3-70b judge | Rs 0, capped at US$0.50 a shop (`release.ts`) | budget assumed |
| Daily count and monthly finance (step 46) | the company's own reports | none (code only) | Rs 0 | measured |
| The founder's review | checks "sahi hai?" answers and corrections | a person | ≈ Rs 1,000 per shop | her estimate |

## Price

The fleet's own cost per shop is Rs 0 in cash today; the price is set by her review time and by what a shop will pay. At Rs 500, the margin is positive only if her time falls below about 2.5 minutes a shop a day (`unit-economics.md`). **Price stays Rs 500 until the first retention month** (her step 37 decision).

## Build or rent

| Part | Build or rent | Why |
| --- | --- | --- |
| Model | **rent** (Groq, behind a swappable call) | free plan; switching reruns the evals |
| Runtime, database | **rent** (Cloudflare, Neon free plans) | Rs 0 |
| The books' rules (KSoR), case files (SSoR), the door (DSoR) | **build and own** | the moat (`moat.md`) |
| Accounting system for accountants | **rent** (QuickBooks adapter, step 45) | accountants already use one |
