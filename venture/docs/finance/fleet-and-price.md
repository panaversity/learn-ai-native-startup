# The fleet and its price

Written with my AI on 22 Dec 2026. Every number is labelled **measured**, **quoted**, **estimated**
or **assumed**, as `venture/docs/unit-economics.md` does. The model in
`venture/product/src/reports/financial-model.ts` (36 tests in
`venture/product/test/finance/financial-model.test.ts`) recomputes the arithmetic; the inputs are
mine to replace.

## 1. The fleet

The workers Ledger Desk runs, or plans to run, for one shop-month:

| Worker | What it does | Who pays for its work | Monthly cost per shop | Label |
| --- | --- | --- | ---: | --- |
| **The close worker** (the main AI worker) | Records the month, categorizes, matches the bank, asks the owner about unclear lines, prepares the review package | The shop's monthly fee | $0.2070 model + $0.0005 runtime + $5.0000 review = **$5.2075** | estimated |
| **The books answer worker** (`ask_books` over the MCP connector) | Answers "what did I spend on flour" from the books, in code, cited | Shared platform cost | small, not separated | assumed |
| **The internal operations worker** (step 46) | Runs my own two operations with a role contract and escalation | The company | not measured | assumed |
| **The GTM report worker** (step 48) | Builds the weekly pipeline report and drafts content | The company | not measured | assumed |
| **The sandbox worker** (step 47) | Serves the made-up sandbox tenant to prospects | The company | not measured | assumed |

The human reviewer (the accountant) is part of the fleet's cost even though she is not an AI
worker: her minutes are the largest line, and that is the point of the next section.

## 2. The price, worked out as 37.6 does

The shape: one customer's price must cover that customer's direct cost, that customer's share of
the fixed platform, and a margin.

| Line | Amount | Label | Source |
| --- | ---: | --- | --- |
| Direct cost, one shop-month | $5.2075 | estimated | `venture/docs/unit-economics.md` section 2 |
| - of which review (30 min at $10/h) | $5.0000 | **estimated** (96% of the cost) | `first-price.md` |
| Fixed cost of the platform, per month | $50 | **assumed** (tools, AI Gateway, Neon, hosting) | my placeholder; no bill is downloaded |
| Shops needed to cover the fixed cost | 14 (50 / 3.7211, rounded up) | worked out from the two rows above | `breakEvenUnits` in the model |
| Price today | PKR 2,500 (~$8.93 at 280 PKR/USD) | **hypothesis**, not tested | `first-price.md` |
| Contribution I, one shop | $3.7211 (8.9286 - 5.2075) | estimated | `first-price.md` |
| Margin today | 41.7% | estimated | `unit-economics.md` |

At the quoted anchors from the interviews (INT-03 and INT-10 pay about PKR 12,000; INT-05 about
PKR 15,000) the same cost gives $37.65 and $48.36 of contribution. That is a market signal, not a
Ledger Desk sale: no owner has bought at any price yet.

**What the fleet's price rests on:** the review line. At double the review cost (60 minutes or
$20/h) the contribution is -$1.2789 per shop: the fleet loses money on every customer. So the next
measurement is not model tokens or runtime, it is how long one real close takes to review and
what an accountant charges for it.

## 3. Build or rent, as 37.7 does

| Option | What it includes | Cost per job | Label |
| --- | --- | ---: | --- |
| **Build (the current stack):** Cloudflare Workers, Durable Objects with Pi Durable, Workflows, Neon | We own the harness, the records and the portability; we still rent the infrastructure | $5.2075 | estimated |
| **Rent (Claude Managed Agents)** | A hosted agent runtime; the model and runtime are the vendor's | $5.2208 | estimated, from `foundation-memo.md` (published rates, a 10-minute runtime assumed) |

They are within about a cent of each other because the review is 96% of both: the harness choice
barely moves the price at this volume. The decision therefore turns on things the price does not
show: portability of the model and the records, the data staying in our Neon under our row-level
security, and the cost of engineering time. The founder's decision is in
`venture/docs/foundation-memo.md`, logged as provisional in the decision log.

## 4. What would change this document

- A measured review time and a quoted accountant rate (they decide the margin).
- A real provider bill for one month (it replaces the $50 assumed fixed cost and the runtime guess).
- An owner who names a price they would pay (it tests the PKR 2,500 hypothesis).
- A fleet that grows beyond the close worker: each new worker adds its own cost row and its own
  review need.
