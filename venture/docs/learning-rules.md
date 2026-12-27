# Learning Rules (Step 43) — FOUNDER CONFIRMED

**Status:** CONFIRMED BY FOUNDER  
**Founder:** Faqeha Noor  
**Confirmation date:** 27 December 2026  
**Dream authorization:** NOT YET AUTHORIZED

The founder confirms all proposed Step 43 Learning Rules as follows:

## 1. Evidence requirements
- Minimum 3 independent assignments supporting a lesson before it may be proposed.
- Evidence must include assignment and experience IDs, outcome, correction details where applicable, and reason.
- Single anecdotes, model self-reports, uncited memory, cross-company data and records without provenance cannot independently support a lesson.

## 2. Scope and isolation
- `company` is the default scope.
- `shared` requires explicit founder approval.
- Candidates are never shared automatically.
- Approved shared lessons retain their origin company ID.
- Dream reads and writes only within one company.
- Company filtering occurs before ranking, retrieval or candidate generation.

## 3. Dream model
- Select the cheapest model that qualifies through documented evaluation.
- Record model identifier, dataset version, evaluation results, cost and latency.
- Record the final choice in `venture/docs/decision-log.md`.
- Model self-evaluation is not sufficient evidence.

## 4. Pass bar
- `minHeldOutCases`: 20
- `minCodePassRate`: 0.95
- `minJudgeScore`: 0.90 on a documented 0–1 scale.
- Judge must differ from the lesson-author model.
- Held-out cases must remain separate from authoring examples.
- Code checks run before judge evaluation.
- Insufficient held-out cases mean the gate cannot pass.

These are confirmed thresholds, not measured performance results.

## 5. Privacy
- Experience records: `mask and restore`.
- Memory/lesson records: `mask`.
- No raw customer secrets, direct identifiers, account numbers, phone numbers or unnecessary financial details in lessons.
- Placeholder mappings remain inside the trusted application boundary.
- Preserve provenance, privacy stamps, tenant isolation and applicable deletion requirements.

## 6. Approval and release
- Dream creates candidate lessons only.
- Human/expert approval is mandatory before a candidate becomes approved or shared.
- Approval records reviewer identity, timestamp, decision and provenance.
- Recurring procedures become KSoR drafts before expert approval.

## 7. Stop and safety rules
- Maximum candidates per Dream run: 10.
- Stop on insufficient evidence, invalid citations, unverified company scope, privacy masking failure, unsupported claims, invalid structured output, or exceeded cost/latency budget.
- Never relax a gate automatically.
- Failed or incomplete runs cannot publish approved lessons.

## Founder decision

**Decision:** All proposed Step 43 Learning Rules confirmed.

**Founder:** Faqeha Noor  
**Date:** 27 December 2026

**Next administrative action:** Add this decision to `venture/docs/decision-log.md` and update `venture/docs/learning-rules.md`.

**Important:** This confirmation does not authorize the first Dream run. Implementation, evaluation evidence, Step 44 budget verification and separate run authorization remain required.
