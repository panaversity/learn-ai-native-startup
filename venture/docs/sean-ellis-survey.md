# The Sean Ellis survey, ready to send

Drafted with my AI, 20 Dec 2026.

## When it is sent

To every pilot user who has completed **two jobs** (two closes, or a close and a month of answered
questions). Sent once per person per pilot, by email or in the AI app, from the founder.

## The questions

1. **How would you feel if you could no longer use Ledger Desk?**
   - Very disappointed
   - Somewhat disappointed
   - Not disappointed (it isn't really a fit for me)
2. **What is the main benefit you get from it?** (free text)
3. **What would you use instead if it went away?** (free text)

The 40 percent "very disappointed" mark is a common signal, not proof: it is reported with its
sample size and weighed with retention, revenue and referral.

## How the answers are stored (no personal details)

- One row per response: `companyId`, the person's role (owner, reviewer, viewer), the three
  answers, a random `responseId`, and the date.
- No name, no email, no phone number. The person is not identified, only their company and role,
  so we can act on the answer without keeping who said it.
- Stored in the production database under the company's row-level security; never in Git.
- The raw message that carried the answer is deleted after it is recorded.
- Aggregate results only are pasted into `venture/evidence/` for the step 27 verdict.
