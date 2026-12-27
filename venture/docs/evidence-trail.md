# Evidence trail

Written with my AI on 22 Dec 2026. One page, from the first problem statement to now: what I
believed, what the evidence said, and what I changed. Each stage links to its file.

| Stage | What I believed | What the evidence said | What I changed | Link |
| --- | --- | --- | --- | --- |
| Step 9 - the problem | Owners of small shops spend hours on their books or pay a part-time bookkeeper. | The first version was too vague to test; the interviews were not run yet. | Rewrote it five times; no hours are asserted without a measure. | `problem.md` |
| Step 12 - real people | Owners do the books alone. | 10 owners: employees enter sales and an accountant does month-end. 3 pay PKR 12,000-15,000. Hours unmeasured. | Problem v5: employee entry + owner verification + accountant review; month-end is the difficulty. | `evidence/interviews/synthesis-1.md`, `synthesis-2.md` |
| Step 14 - the prototype | The owner wants quick clarification of unclear lines. | 5 sessions: owners need category names, not codes; want "not sure"; want outlet totals and a previous month. | Four changes in solution-concept v2, each tied to session IDs. | `evidence/prototype-sessions.md`, `solution-concept.md` |
| Step 15 - the idea gate | The idea is ready. | Gate 1 partly passed (hours unmeasured); gate 2 partly; gate 3 unmet (no customer action). | **Proceed with accepted risk**, written plainly, not as validation. | `idea-gate.md` |
| Step 27 - the PMF verdict | A pilot will produce the numbers. | No pilot ran, so the verdict has no data. | The template refuses data-free numbers; the verdict is not made. | `pmf-verdict.md` |
| Step 42 - the Launch gate | The operations are ready. | The launch gate document is not written; the week away has not happened. | Stayed honest: the docs are built, the proof is not. | `operations/`, `step-42-the-founder-operating-system/NOTES.md` |
| Now - step 51 | The company can be shown at Demo Day. | 532 product tests pass; the product is on staging; zero customers; no production deploy; the five tests are partly passed. | Record the truthful gate: NOT PASSED on all three parts, with the pieces that exist. | `scale-gate.md`, `traction.md` |

## The line through it

Every gate decision follows from what I actually had: "proceed with accepted risk" at step 15,
"no verdict" at step 27, and "not Scale yet" now. None of them is padded. The same evidence that
made me continue also makes me say what is missing.

## What changed my mind most

1. **The accountant is already in the process** (interviews): the buyer is the owner, but the work is shared.
2. **Owners want names, not codes** (prototype): a small finding that changed the screen.
3. **Review time is the margin** (cost model): building more features will not fix it; measuring will.

## What I would open first if I started again

The interviews before any code, and the accountant conversation before any pricing.
