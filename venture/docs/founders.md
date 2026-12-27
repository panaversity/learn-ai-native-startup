# Founding Pair — Ledger Desk

## Who owns what

### Builder (FAQEHA NOOR)
- Code, tests, tech stack, specs
- The AI Worker, MCP connector, evals, deployment
- Evidence gathering (interviews, notes)

### Domain Expert (fabric retail)
- Bookkeeping rules (the twenty rules in `venture/ksor/`)
- Review contract — signs it, applies it
- Customer relationships in the domain
- Approval authority for every rule in the KSoR

### Both
- Evidence (interview notes, data, decisions)
- Decisions about direction, pricing and priorities
- The decision log (`venture/docs/decision-log.md`)

## How you decide

### Decided alone

| Who | What |
|---|---|
| Builder | Tech decisions — libraries, database, deployment, test strategy |
| Expert | Bookkeeping rules — what counts as a business expense, when a month closes, bad-debt policy, review contract content |

### Decided together

- Pricing and packaging
- Customer-facing choices (who to pilot with, what to promise)
- Feature priority — what the worker builds next
- Anything that changes the twenty rules or the review contract

### Settling a disagreement

**Option A — the expert decides.** When a disagreement touches the domain (bookkeeping treatment, what the worker should do with a transaction), the expert's judgment wins. The expert owns the problem and the review; the builder owns the stack and the tests. On domain questions the expert is the final authority.

If the disagreement is about **technology** (not the domain), the builder decides.

If the disagreement is about **neither** (a business choice like pricing or priority), talk it through — one question at a time, both views written down — and record the decision in `venture/docs/decision-log.md`.

## Time and commitment

| Who | Hours per week |
|---|---|
| Builder (FAQEHA NOOR) | ~30 hours |
| Expert  | ~5 hours (two working sessions per step, plus rule approvals) |

### If time changes

- If either person's available hours drop for a known period, say so early — record it in the decision log.
- A temporary drop means scope shrinks, not quality: fewer features, same tests, same review.
- If a drop becomes permanent, revisit this document together and update the commitment line.

## Legal note

Equity, ownership and any formal agreement between the founders need a lawyer. This document records working roles and commitments only — it is not a legal agreement and does not draft legal terms.