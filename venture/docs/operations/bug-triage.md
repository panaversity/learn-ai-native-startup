# Bug triage (step 42)

Draft by the co-founder, 16 Dec 2026. Response times follow the founder's 24-hour promise (step 33, `docs/security/incident-response.md`); the rest are suggestions for her to set.

## Decision tree

1. **Could one shop see, change or lose another shop's data, or did personal data leak?**
   Yes: **S0**. Stop the switch (coordinator `mayStart` off), follow `incident-response.md`, tell affected shops within 24 hours. Founder, now.
2. **Was an entry posted without the owner's yes, posted twice, or a wrong amount posted?**
   Yes: **S1**. Pause posting for that shop; correct with a new entry the owner confirms (never edit history); test that reproduces it before the fix. Founder, same day.
3. **Did the night list, a reply or sign-in fail for a shop?**
   Yes: **S2**. Check `/status`, the runbook (`product/docs/runbook.md`); fix within 2 days; tell the shop what happened.
4. **Wrong wording, slow but working, a screen glitch?**
   **S3**. Into the next weekly sprint if it meets the spec template.
5. **A feature request?** Not a bug: the scope rule (3 shops asking unprompted) decides.

## Every bug, whatever its level

- Written in the bug list with: date, shop (A to E, never a name), level, what happened, who owns it.
- Fixed with a test first that fails before the fix.
- A cross-tenant leak is always S0, even if no real data moved.
