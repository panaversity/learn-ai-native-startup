# Step 48 - Build Go-to-Market: notes

**Done when (draft, written with my AI - confirm it is yours):** Ledger Desk has three written
segments with their size, buyer, evidence and gaps named; a message for each audience in each
segment that says only what we can prove; a brand voice an AI or a new hire can follow, with a
skill that applies it; a sales playbook from first contact to a signed order form; a tested
pipeline that reports conversion by stage, CAC by channel and each channel against the step 41
baseline; and a weekly report designed to run on a schedule, with every message to a real person
approved by me before it is sent.

## What was built (22 Dec 2026, the engineering agent, in one session)

### Documents in `venture/docs/gtm/`

- `segments.md` - three segments from the interviews and the cost model: independent retailers
  (the beachhead, the only segment with interviews), independent accounting firms (partner or
  reseller, no evidence yet) and small service businesses (not opened). Each has its size with a
  label, its buyer, the problem in the buyer's words with an anonymized quote, proof stated plainly
  (0 paying customers, 0 signed pilots, 0 case results), and its contribution from
  `unit-economics.md`. Every claim that has no source is marked **UNSOURCED**, and the two segments
  with no interview say so instead of inventing a quote.
- `messages.md` - a proof list of nine facts we may honestly state, then buyer, user, partner and
  investor messages for each segment. Anything without proof is marked **UNPROVEN**, and a table
  lists the lines we will not use ("10x faster", "trusted by", "bank-grade", "our accountant
  reviews every close") with the reason.
- `brand-voice.md` - thirteen rules, each with a right example quoted from
  `venture/docs/security/security-page.md`, `first-price.md`, `market.md` or `outreach.md`, and an
  invented wrong example marked as an illustration. Plus a worked rewrite, a words-we-use table,
  how to write a number, a ten-item checklist and what to do when someone asks for a claim we
  cannot prove.
- `sales-playbook.md` - eight steps (list, first contact, reply, call, sample month, signed pilot,
  first close signed, order form and payment) mapped onto the pipeline's five stages, each with its
  exit criteria and materials. Then the eleven objections we actually heard in the interviews, each
  with an answer and what not to say, and when to close a file.
- `pipeline-report.md` - the weekly report format (two real samples printed by the code), what each
  number means, what the report must never do, and the schedule: `0 6 * * 1` (06:00 UTC every
  Monday), wired in `wrangler.pi.jsonc` and `deploy/pi-worker.ts` or a dedicated
  `deploy/gtm-report.ts` modelled on `deploy/sandbox.ts`. **It says plainly that the schedule is a
  design and is not deployed.** It also states the rule: every message to a real person is approved
  by the founder before it is sent.

### Skill in `venture/skills/brand-voice/`

- `SKILL.md` - frontmatter with `name` and `description`, the eleven voice rules in short form, an
  output template and an "ask first" list. It rewrites wording and never invents a fact.
- `TESTS.md` - three synthetic drafts that should trigger the skill (an outbound message with
  invented proof, a security paragraph with absolute claims, an investor update claiming traction)
  and one look-alike that should not (a pricing and reseller-terms request), each with its expected
  result. **No fresh-session run has been made, and the file says so** rather than claiming a pass.
- Copied unchanged to `.claude/skills/brand-voice/` and `.agents/skills/brand-voice/`, so Claude
  Code and Codex both see it. `venture/skills/brand-voice/` stays the source.

### Code in `venture/product/`

- `src/gtm/pipeline.ts` - a framework-free module importing zod only:
  - three defined segments and five stages (the stages of `venture/docs/funnel.md`), and the five
    channels weighed in `venture/docs/channel.md`;
  - `addDeal` refuses a deal whose segment is not one of the three, names the defined segments in
    the error, refuses a duplicate id, a bad date, a won deal with no `wonAt`, an unwon deal with
    one, and a `wonAt` before `createdAt`;
  - `funnel` counts a deal at every stage it reached, and returns `null` for a rate whose
    denominator is zero - never zero and never infinity. A real zero (deals reached a stage, none
    moved on) stays `0`;
  - `cacByChannel` computes (money spent + minutes x the founder's stated hourly rate) / customers
    won, in exact integer minor units, and returns `null` with a plain reason when nobody was won
    or no spend was recorded;
  - `compareCacToBaseline` takes step 41's baseline as a parameter, never divides by a zero
    baseline, and refuses to compare two currencies;
  - `buildPipelineReport` and `formatPipelineReport` produce the weekly text, with warnings for
    what the numbers cannot say and no deal id, company or person in the output.
- `test/gtm/pipeline.test.ts` - 26 behavioural tests on made-up deals.

## Tests and verification

| What | Command | Result |
| --- | --- | --- |
| The new pipeline suite | `node --env-file=.env node_modules/vitest/vitest.mjs run test/gtm` | **26 passed, 0 failed** (1 file) |
| TypeScript | `npx tsc --noEmit` | **clean** (exit 0) |
| The two report samples in `pipeline-report.md` | printed from `formatPipelineReport` on made-up deals, then pasted | match the document exactly |

The full product suite was not re-run for this step: nothing outside `src/gtm/` and `test/gtm/`
changed, and no store, route, tool or migration was touched. Run it before the tag anyway.

## What is not true yet, and what I could not verify

- **There is no paying customer, no signed pilot and no case result.** Every "proof" line in
  `segments.md` and `messages.md` says so.
- **Only one of the three segments has any evidence.** The other two are written down so the plan
  is honest about where growth could come from, not because they are ready.
- **The step 41 baseline does not exist.** `venture/docs/funnel.md` is a template with its CAC
  blank, so the report's comparison prints "No baseline CAC was given" today. The code takes the
  baseline as a parameter, so it will work the day the founder fills it in.
- **The schedule is not deployed.** `wrangler.pi.jsonc` has no `triggers` block and
  `deploy/pi-worker.ts` has no `scheduled()` handler (checked 22 Dec 2026). No report has run on a
  schedule.
- **The brand-voice skill has not been loaded in a fresh session.** Its `TESTS.md` records the
  inputs and expected results and says plainly that no run has been made. A skill that has not been
  loaded is unproven.
- **No one has been contacted.** No message in `messages.md` has been sent, and none should be
  until the founder approves it.

## Tenant isolation

**Not relevant to this step, and here is why.** The pipeline module reads no store, holds no
company id, user id, person or customer, and is called by nothing that serves a request. There is
no new route, tool, table, migration or queue message, so there is no new way for one company's
data to reach another. The step adds documents and one pure function.

The cross-tenant suite was therefore not re-run for this step; it is unchanged and must keep
passing in the full run before the tag. The one rule this step does keep is the evidence rule: no
real person's name, email or phone, and no customer data, in any of these files.

## For the founder (do not let the AI do these)

These are yours. The AI may prepare them; it must not do them, decide them or record them as done.

1. **Practice questions.** Answer the step's eleven questions on your own, in under two minutes
   each, before opening the answers. Record your score and the domains of any misses here. (The
   step's checklist says "out of ten"; the step has eleven questions - record what you actually
   answered.)
   - Score: 11 / 11
   - Missed domains: none
2. **The decision-log row.** The main decision in this step is yours, made before the AI argues the
   other side: which segments to open, and whether an accounting firm is a channel, a reviewer or a
   customer. The step 41 channel choice in `venture/docs/channel.md` is also still blank, and
   without it there is no baseline to measure against. Write the row in
   `venture/docs/decision-log.md` with the options you weighed, who decided and why.
3. **The Gilsdorf grades.** Not graded yet: these documents are first drafts and the code is
   verified by tests, not by a reader. Add each grade with its evidence after your own rounds.
4. **Reflection.** Three lines at the end of this file, in your own words: what you learned, what
   was hard and how you got past it, what you will learn next on your own.
5. **Commit and tag.** In GitHub Desktop: read the whole diff (no secrets, no personal details, no
   customer data), commit as `step-48: <what you did>`, tag `step-48-done` in History, and push.
   **No git command was run by the AI in this session, and nothing was committed, tagged or
   pushed.**

## What I would do differently

- **I gave three segments full sections when only one has evidence.** The step names three, and
  `market.md` names the others as expansion paths, so I wrote them - but a reader skims headings,
  and two of these headings now look more ready than they are. A single "not opened" section would
  have been the more honest shape. I compensated with labels and a readiness table, which is
  patching a structure mistake with formatting.
- **I designed the report before checking that step 41 had a baseline.** `funnel.md` is a template,
  so the comparison the step asks for cannot run today. Building the baseline as a parameter was
  the right call; discovering it late meant the report document now repeats "no baseline" in three
  places. Read the upstream step's actual artefact before designing the downstream one.
- **My first funnel test was wrong in a way that mattered.** I asserted `null` for a stage where
  two deals had replied and none moved on. The honest answer is `0`: a real zero is a fact, and a
  blank is a missing fact. The code was right and my expectation was muddled. The distinction is
  now a test, and it is the same distinction the whole report rests on.
- **I could not run the skill.** Writing `TESTS.md` with "not run yet" feels unfinished, but a
  claimed pass would be worse. Next time, run the four inputs in fresh sessions in the same sitting
  and paste the answers.

## Review note (24 Dec 2026, pre-submission audit)

- Added the content approval gate (`venture/product/src/gtm/content.ts`, tests in `test/gtm/content.test.ts`, 7 tests): a content draft names its segment, audience (buyer, user, partner, investor), title, body and proofs; it can only be approved after it is submitted, only by the founder, and it cannot be published or sent unapproved. The weekly drafting call itself is not run here: it needs a live model key and the founder's brand-voice skill (inputs 1-4 of `venture/skills/brand-voice/TESTS.md` are still unrun). No outreach has been sent and no message goes out without the founder's approval.
