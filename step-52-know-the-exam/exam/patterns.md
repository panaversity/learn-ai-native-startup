# Patterns

## Sample questions (exam guide section 7)
Written with  the guide's samples and answers.
1. S1–S7: answer patterns and tempting wrong options
S1 — Validate with costly action
- Right-answer pattern: A real customer signal is an action that costs the customer time, money, data or commitment—not a compliment about a future product.
- A is tempting: Eleven positive responses look like strong demand, but none proves willingness to act.
- C is tempting: A larger survey improves the sample size, but repeats the same weak evidence.
- D is tempting: A polished demo feels like progress, but building before validation risks solving an unproven problem.
S2 — Tenant identity must be trusted
- Right-answer pattern: Derive the company from verified sign-in and enforce tenant isolation in the database, not through model instructions.
- B is tempting: A clear tool description may guide the model, but it cannot enforce access control.
- D is tempting: Logs can reveal mistakes, but reviewing them later does not prevent unauthorized access.
S3 — Measure the correct rate
- Right-answer pattern: Calculate verified autonomy using accepted-without-correction jobs divided by all jobs, then interpret retention separately.
- B is tempting: It uses the accepted counts directly as percentages and overclaims product-market fit.
- C is tempting: Fewer corrections sound positive, but remaining corrections still require review.
- D is tempting: Accepted work increased, but the number of active companies stayed at four, so retention did not fall.
S4 — Include every direct cost
- Right-answer pattern: Contribution I is revenue per accepted result minus all direct costs, including model/runtime costs and human review.
- A is tempting: It treats 30 minutes of review as a full hour.
- C is tempting: It subtracts human review but forgets the $6 model/runtime cost.
- D is tempting: It subtracts model/runtime costs but ignores the accountant's review.
S5 — Evaluate before releasing
- Right-answer pattern: A proposed lesson must pass held-out evaluation, become an immutable release, run as a canary, and only then reach everyone.
- B is tempting: It freezes a release before confirming that it passed evaluation.
- C is tempting: It starts a canary before creating the immutable release needed for controlled rollout and rollback.
- D is tempting: It tests on real assignments, but exposes customers before the evaluation gate.
S6 — Piggyback before building a separate ecosystem
- Right-answer pattern: Meet customers in the platforms they already use, standardize behind one port and adapters, then distribute through their marketplaces.
- A is tempting: Owning the database sounds like control, but forces customers away from trusted systems.
- B is tempting: Separate products may look tailored, but multiply maintenance and fragment the architecture.
- D is tempting: A partnership sounds valuable, but waiting for leverage delays the marketplace entry that could help build it.
S7 — Balance precision and recall
- Right-answer pattern: Reduce unnecessary alerts through explicit duty rules while preserving material-event coverage, then measure precision and recall again.
- A is tempting: Perfect recall sounds sufficient, but ignores the alert noise causing the owner to disengage.
- C is tempting: The model can classify events, but it should not own the final interruption rules.
- D is tempting: Repeating alerts may increase visibility, but makes the noise problem worse.
Source: PCSF-F Exam Guide, section 7. Pasted text.txt
## Patterns across the samples
- Evidence before building: actions count, compliments don't (S1).
- Enforce it in code, not in the prompt (S2).
- Read every number, not just the flattering one (S3, S4, S7).
- Check before releasing widely (S5).
- Keep one core and adapt at the edges (S6).
