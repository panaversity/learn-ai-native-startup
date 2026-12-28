# CloseBook: a memo for a first partner

**For an accountant or a small firm who might close the first real months with us.** Not for an investor: `../finance/raising.md` says why not now. Draft by the AI, 2026-12-25. *A second AI from another company hasn't checked it yet.*

## The problem

Small shops hand their papers over late, and the accountant spends the month-end asking what a payment was. **Five talks with shop owners support part of it:** four gave an amount missing from their books, and none had late books ([synthesis 2](../../evidence/interviews/synthesis-2.md)). Nobody has used or paid for the product. [What we would need to hear, and when we stop](../problem.md).

## What we have

A product that is [built and tested, with made-up shops, on one computer](../launch-gate.md):

- It [matches bank lines with papers, and asks the owner about the rest](../../product/docs/architecture.md).
- **It closes nothing without an accountant's signature.** [The door to the books](../../product/test/door.test.ts) checks that on every change.
- [One shop can't reach another's books](../../product/test/cross-tenant/walls.test.ts), by the database itself.
- Owners use it in [the AI app they already have](../../product/docs/client-matrix.md), or on our own page. *Not yet tried in the real apps.*
- In a load test, [50 made-up months closed at once and none was booked twice](../../product/docs/load-report.md).

## What we don't have

- [A customer, a payment or a pilot](../../evidence/pilots/README.md)
- A close an accountant has checked. One has approved [our twenty rules](../../ksor/knowledge/rules/index.md) and signed the [review contract](../review-contract.md), but no rule sets a limit or a category in code yet, so every unsure line goes to a person
- [An outside review of our security, or a certificate](../security/security-page.md)
- A live service. Nothing is deployed

## The numbers

All assumed. The sums are tested, the inputs aren't.

| | | From |
| --- | --- | --- |
| Price of a signed month | $150, a placeholder | [pricing](../pricing.md) |
| What it leaves, before the payment company's share | $107 | [unit economics](../unit-economics.md) |
| CAC, LTV, payback | **none:** nobody was approached | [funnel](../funnel.md) |
| Break-even | 10 shops, with the founder paid for ten hours a week | [plan](../finance/plan.md) |
| Runway | 4 months in the slow case, on an example of $6,000 | [plan](../finance/plan.md) |
| **The weakest number** | one hour of checking. At three hours the plan fails | [plan](../finance/plan.md) |

## Why would it last?

[It wouldn't yet.](../moat.md) A rival could copy the product. They couldn't copy an accountant who has signed forty months with us, and the hard cases from those months. That is what we want to build with you.

## Who

One founder, [an AI engineer who teaches, and who doesn't know accounting rules](../../founder-bio.md). An AI drafts and builds, the founder decides. The missing half is you.

## What we ask

1. **Twenty minutes:** find what is wrong with [one made-up month](../enterprise/demo.md).
2. If it is worth it to you: **one real shop, one month**, on [written terms](../pilot-terms.md) that a lawyer has read first.
3. Your minutes, counted. They decide whether this is a company.

*What we don't ask: money, or your clients' names.*

---

**Rounds of improvement, by the AI on its own work.** Round 1: claims 7, clear 7, honest 8. It was written for an investor and said "accountants spend hours", without a source. Round 2: another reader, that sentence became a belief, and the runway row says that its cash is an example. Claims 9, clear 8, honest 9. It stopped there.
