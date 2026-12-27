# Cadence: the sprint and the week

Template prepared with my AI, 21 Dec 2026. **The rhythm is mine to choose: every blank marked
TO CONFIRM (founder) is a decision I make, not the AI.** What the AI does inside the rhythm is
fixed by the rails in `venture/product/CLAUDE.md`.

A cadence exists so work moves on a rhythm instead of on my attention. One sprint, one goal;
work arrives through triage and the spec template, not through side channels.

## 1. The sprint - DECIDED (22 Dec 2026)

- Sprint length: **one week** - shorter when the work is uncertain.
- Sprint starts: **Monday 09:00**.
- The sprint goal: one sentence, written at planning, in the decision log when it changes scope.
- Definition of done for a sprint item: the spec's done-when sentence is tested, the tests pass,
  I have reviewed it, and it is committed. A deploy is a separate approval.

## 2. The weekly rhythm - DECIDED (22 Dec 2026)

| When | What | Who | Output |
| --- | --- | --- | --- |
| Monday 08:00 | **The weekly metrics brief arrives by email** (step 42's requirement; the Cron Trigger runs in UTC) | A Cron Trigger builds it; the founders read it | Exceptions first, then the numbers |
| Monday 09:00 | Sprint planning: read the brief, choose the goal, pull from the backlog | Founder decides; AI prepares | The sprint goal and the items |
| Tuesday-Thursday | Build: specs become tests, tests become code | AI developer; founder reviews | Tested changes |
| Wednesday | Mid-sprint check: is the goal still right? | Founder + AI | Keep, cut or re-scope |
| Friday | Review: what shipped, what didn't, why; decisions recorded in `venture/docs/decision-log.md` | Founder | Accepted or sent back; one row per decision |

## 3. Who does what

- **Founder:** decides, approves each deploy, commits and pushes, talks to customers, signs with
  the human reviewer. Never the one doing routine support or triage by hand.
- **AI co-founder:** challenges the choice, drafts the spec, asks the questions, never invents
  evidence and never decides for me.
- **AI developer:** writes the failing tests first, then the code, runs them, proposes the deploy.
- **Workers:** do the routine work by rule; what falls outside the rule escalates to a named
  person by the agreed path and records why (see `bug-triage.md`).
- **The human reviewer (accountant):** signs the domain rules and the close; a draft is never
  shown as approved.

The team today: **the founder (me)** - the AI co-founder and AI developer are tools, not people; the accountant reviewer joins when one commits.

## 4. The rules the cadence keeps

- A decision that needs me waits for planning or review, except an S1 in triage: that interrupts.
- The brief is read **before** planning, and its exceptions are the first agenda item.
- Nothing is "done" because it works on my machine: the tests and my review come first.
- A week with no decision for me is a good week, not a gap - if the rules handled it.
- The cadence is checked monthly: which meeting could be an async note, which rule should be written?

## 5. The Monday brief runs without me

The brief is built by `venture/product/src/operations/weekly-brief.ts` from the week's usage rows,
the contribution statement and the funnel, and delivered as text with no customer names.

The Cron Trigger line is documented here, not added to `wrangler.jsonc` (that change is the
founder's approval at deploy):

```jsonc
"triggers": {
  "crons": ["0 8 * * MON"]
}
```

What the scheduled handler must do when it exists: read each company's usage under its own
row-level security or by an audited service identity, build the contribution statement for the
month, read the funnel counts, call `buildWeeklyBrief`, and send `formatWeeklyBrief(brief)` to
the founders.

- Where it is sent: **email** (DECIDED 22 Dec 2026); the destination address is supplied at deploy as a Worker secret.
- Who "the founders" are: **the founder (me)** today (DECIDED 22 Dec 2026).
- What happens when a source is empty: the brief still goes out, with the metric marked missing
  and why - never a zero and never silence.
