# Step 24: Security Review Before Any User

**Done when (drafted with my AI, confirm it is yours):** `security-review.md` has a threat model covering the messaging channel, findings in all five areas each fixed with a test or accepted in writing with a date, a Promptfoo red-team run against staging recorded as findings and passing on the fixed product, a person's review of sign-in, secrets and data handling, and `privacy-notice.md` and `pilot-terms.md` written with the lawyer note; Defence 3 recorded.

## What I did (with my AI, 20 Dec 2026)

- Read every attack surface myself (tenant module, role table, approval links and their re-check, WhatsApp webhook, bank webhook, receipt path, MCP sign-in and demo key, hidden screen tools, confirmation sealing) before letting the AI's pass near it.
- The AI first pass and my own pass found five real issues; all five are fixed with a test that failed first (see `security-review.md` section 2):
  - **F1 (High):** the door's idempotency claim was check-then-act and ran before the approval control, so two concurrent copies could both post, and a refused-then-approved post became a false replay. Now the controls run first, the claim reserves atomically, and an unfinished claim is `OUTCOME_UNKNOWN`.
  - **F2 (High):** stored XSS through JSON embedded in the review screen's script block. Now escaped with `jsonForScript`.
  - **F3 (Medium):** WhatsApp duplicate handling was check-then-act. Now one atomic `claimMessage`.
  - **F4 (Medium):** the signed bank webhook body was used without validation. Now a strict schema.
  - **F5 (Low):** the confirmation code told an unknown code from someone else's (an oracle). Now one message.
- Six findings accepted in writing with a reason and a revisit date; the rest checked and recorded sound.
- `npm audit`: 0 vulnerabilities. A scan of `venture/` for key-shaped strings: none.
- `venture/docs/security-review.md` sections 1 to 3; `evals/redteam/promptfooconfig.yaml` prepared; `privacy-notice.md` and `pilot-terms.md` drafted from `data-permission.md`, each saying a lawyer should read it first.

## What is not proven yet

- The Promptfoo red-team run has not run: it needs staging deployed and a model key.
- No person has reviewed the sign-in, secrets and data-handling code (section 4 is empty).
- Defence 3 has not been recorded.
- **Review pass (22 Dec 2026):** F5 (one message for an unknown or someone else's confirmation code) is fixed in `src/confirmations/confirmations.ts` and now has a test: `test/long-work/tasks-events-confirmations.test.ts` checks that an unknown code and someone else's code give the identical refusal.

## NEEDS HUMAN (exactly what I must do)

1. Run the red-team config against staging as a made-up company (cost estimate first); add every failure to section 2 as a finding.
2. Ask a person who knows security to review the sign-in, secrets and data-handling code; record who (by role) and what they found in section 4, then sign off the review.
3. Fill in the provider list and the retention periods in the privacy notice and pilot terms; have a lawyer read both.
4. Record Defence 3 (up to five minutes) and put the link at the top of this file.
5. Practice questions; commit, tag `step-24-done`, push.

## Gilsdorf rounds

- **Round 1 (my AI's review of this step's work): 9/10.** Strong: two High findings were real and are fixed with tests (the idempotency ordering bug would have double-posted at concurrency), accepted risks are written and dated, and no key-shaped string exists in the repo. Below 10: the automated attack run and the human review are still missing.

## Practice questions

Practice: 11 of 11 (1 B, 2 D, 3 C, 4 A, 5 D, 6 A C, 7 B, 8 D, 9 A, 10 C, 11 C)
Missed: none

Answered one at a time on 21 Dec 2026, without AI help; marked afterwards by the practice-questions script
(Domain 5: 11 of 11).

## What I would do differently

**Draft written with my AI from this step's notes - confirm or rewrite in your own words.**

If I did this step again, I would run the red-team config against staging before finishing, because it needs a deployed staging and a model key and has not run yet. I would ask a person who knows security to review the sign-in, secrets and data-handling code and record the findings in section 4. I would also fill the provider list and retention periods and have a lawyer read the privacy notice and pilot terms, then record Defence 3.

## Reflection

1. I learned how to review an AI application's security using threat models, AI reviews, human checks, least privilege, and automated red-team testing.
2. The hardest part was understanding how to identify security risks and decide whether to fix or formally accept them. I got past it by connecting each risk with the correct defence and verification test.
3. Next, I will independently explore Promptfoo, practical threat modelling, and continuous security testing to make AI applications safer.
