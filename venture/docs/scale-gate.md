# The Scale gate

Written with my AI on 22 Dec 2026. The three parts, each with evidence for and against, and an
honest verdict. **FOUNDER DECIDES** the final call; this document does not make it.

## Part 1 - The company runs without the founder in the loop

**Passes when:** my own operations run on workers, and a real week away showed what stalled and
was fixed (steps 42 and 46).

For:
- The internal worker's role contract, dispatcher, escalation and queue are built and tested (7
  tests): `../product/src/internal/worker.ts`, `step-46-the-company-runs-on-workers/NOTES.md`.
- The operations documents exist (audit, cadence, spec template, triage): `operations/` in `venture/docs/`.
- The weekly brief is real code with 8 tests: `../product/src/operations/weekly-brief.ts`.

Against:
- **The week away has not happened.** `venture/docs/operations/week-away.md` is a template.
- The two internal operations are not registered in the control plane, and escalations are not wired to a real channel.
- The Cron Trigger for the weekly brief is documented, not deployed.
- No worker runs my company today: I am the only operator.

**Verdict: NOT PASSED.** The pieces exist; the proof does not.

## Part 2 - The moat holds

**Passes when:** the edge-case suite, the integration audit and the moat narrative answer the
copycat question with evidence (step 45).

For:
- The edge-case harness is real and refuses unapproved, unsourced or draft cases (15 tests): `../product/src/moat/edge-cases.ts`, `edge-cases.md`.
- 20 admitted KSoR rules, each with a source, and versions recorded in every door decision.
- The governed door and the tenant wall are tested attacks, not just features.

Against:
- No real expert case exists; the three examples are SYNTHETIC.
- The external adapter, the integration audit, `growth-and-platform-risk.md` and `moat.md` are not built (`step-45-your-moat/NOTES.md`, "What is left").
- No customer data, no years of judgment, and no measured accuracy advantage over a plain model.
- A rival with the same stack could copy the code; only the rules, the cases and the customer relationship are hard to copy, and none of those is proven yet.

**Verdict: NOT PASSED.** It is a design that could become a moat, not a moat.

## Part 3 - It earns more than it costs, and keeps improving

**Passes when:** contribution, price, CAC, LTV and payback are known; the verified autonomy rate
is rising and cost per job falling (steps 36, 44 and 49).

For:
- The cost model and contribution are exact-money code with tests: `../product/src/reports/contribution.ts`.
- The learning, release and canary machinery exists with its budget in exact minor units (36 + 39 tests): `../product/src/learning/`, `../product/src/releases/`.
- The twelve-month model, three scenarios and the cap table are tested (36 tests): `finance/plan.md`, `finance/raising.md`.

Against:
- **Zero paying customers, zero revenue.** Contribution is estimated at $3.7211 a shop-month, on a price that is a hypothesis.
- **CAC, LTV and payback are PENDING**; the verified autonomy rate has never been measured in a real close.
- The margin at the current price is 41.7%, below both price floors, on an estimated cost whose review line is 96% and guessed.

**Verdict: NOT PASSED.**

## The decision

Two of three parts have real pieces and no proof; the honest answer is **stay in Scale, keep building**.
What would move each:
- Part 1: take the week away (a real week, unreachable), then fix what stalls.
- Part 2: the expert's real cases, the external adapter, and one measured accuracy comparison.
- Part 3: one pilot month through the product, a measured review time and an accountant's quoted rate.

**FOUNDER DECIDES** which comes first - and the answer may be "not this year", which is a valid,
honest decision.
