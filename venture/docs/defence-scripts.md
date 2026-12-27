# Defence scripts (quick draft)

Use your own words. Do not read this word-for-word. Show your real files/screens while talking.

## Defence 3 — Step 24 (Security Review, ~5 min)
1. **It works (30-45s):** Show staging/product running (or local run/tests passing). Show `venture/docs/security-review.md`.
2. **One job through code (60-90s):** Pick one job (e.g., bank CSV + receipt -> categorization/review record). Trace trigger -> handler -> tool/DB -> result/log.
3. **One isolation/approval decision (60-90s):** Explain where company/person comes from (session/membership, never model input). Show the test/check that blocks cross-tenant access or requires approval.
4. **One security finding you fixed (60-90s):** Name one real finding, show fix, show test proving it. If accepted risk, show written reason/date.
5. **Close (15s):** What is still risky and what you would fix next.

## Defence 4 — Step 27 (PMF Verdict, ~5 min)
1. **Evidence for/against:** Show `venture/docs/pmf-verdict.md` and key evidence files. Mention numbers vs targets honestly.
2. **Decision:** Proceed / adjust / pivot / park / service-first — say which and why.
3. **Strongest argument against:** Give the best counterargument.
4. **Your answer + one change:** Answer it with evidence; name one thing you changed because of evidence.

## Defence 5 — Step 35 (Production Ready, ~5 min)
1. **It works:** Show production/staging health, CI, or runbook.
2. **One job through code/trace:** Trigger to result with logs/trace.
3. **One isolation/approval decision:** Company from signed-in context; show test.
4. **One decision you made:** A design/ops choice from decision log. What option you rejected and why.

## Defence 6 — Step 42 (Founder Operating System, ~5 min)
1. **Evidence for/against:** What is running without you vs what still needs you.
2. **Decision:** Your launch/gate decision.
3. **Strongest argument against:** Why this may not be repeatable yet.
4. **One change made:** A process/metric/cadence change based on evidence.

## Defence 7 / Capstone — Step 51 (~10 min)
1. **Live demo:** Show the Universal AI Application working.
2. **Evidence trail:** Idea -> MVP -> Launch -> Scale, with where evidence lives.
3. **Numbers:** contribution, price, CAC, LTV, payback (honest; assumptions labeled).
4. **Moat:** Why this is hard to copy.
5. **Week away / runs without you:** What happened or what would break.
6. **Next 90 days:** Concrete plan.
7. **Required reading paragraph:** In NOTES, include the “Sell the work, not the software” reflection.

## After recording
- Put each link at the top of that step's `NOTES.md`.
- Keep raw recordings outside repo if they contain personal data.
- Do not fabricate metrics, customers, payments, or pilot results.
