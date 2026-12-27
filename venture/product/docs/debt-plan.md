# Debt plan

Triaged from `debt-audit.md` with my AI (20 Dec 2026). **Confirmed as proposed by the founder
on 25 Dec 2026** (sprints 1-3 and the five acceptable-debt items with their revisit dates; no finding
rejected). Customer work continues in every sprint.

## Fix now (sprint 1 - done)

| Item | Why now | Test |
| --- | --- | --- |
| D1 mixed currencies summed | money correctness, a rail | `mcp.test.ts` "never sums two currencies" |
| D2 malformed WhatsApp body | crash on the customer door | `whatsapp.test.ts` "signed but malformed" |
| D3 id collisions across isolates | the audit trail must not lie | `dsor.test.ts` "ids that don't collide" |
| D20 CLAUDE.md drift | the next session must know where things live | - |

## Fix in parallel (sprint 2)

D4 retry cap and saved attempts; D5 event delivery isolation; D8 push the period filter into the port;
D9 one query for open questions; D12 unknown resource/prompt tests; D13 close_period test.

## Fix later (sprint 3)

D6 summary truncation; D7 request size limits (with step 29); D10 conversation cap; D17 migration policy.

## Acceptable debt (written, with a date to revisit)

| Item | Reason | Revisit |
| --- | --- | --- |
| D14 no browser test of the screen | needs a browser in CI; step 34 tests real clients | step 34 |
| D15 Neon adapter tests skipped | needs my Neon branch, run in the deploy checklist | first production deploy |
| D16 no Worker integration test | the staging smoke test covers the deployed shell | step 34 |
| D18 no rate limits yet | step 29 adds the per-key limit; codes are bound and single-use | step 29 |
| D11 no model router yet | step 29 is its step | step 29 |

## Additions to `CLAUDE.md` (approved by the founder 25 Dec 2026; now under "Rules added after the step 28 audit" in `CLAUDE.md`)

- Confirmations: an irreversible tool asks first, and the sealed state is bound to company, person,
  tool, arguments and expiry, claimed once.
- Ids are random (a per-instance counter collides across isolates).
- The door claims its idempotency key after the controls, atomically; an unfinished claim is
  OUTCOME_UNKNOWN, settled by reconciliation.
- Usage rows take their company from the caller, never from the row.
