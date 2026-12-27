# Pipeline report

Draft, 22 Dec 2026. The weekly report the founder reads on Monday: the pipeline by segment and
stage, CAC by channel, and each channel against the step 41 baseline. It is built by
`venture/product/src/gtm/pipeline.ts` and tested by `venture/product/test/gtm/pipeline.test.ts`.

**Two plain statements before anything else:**

- **The schedule is a design. It is not deployed.** No Cron Trigger exists in this repository
  today, no scheduled handler calls this code, and the report has never run on a schedule. It has
  run only as a function, on made-up deals, in the tests.
- **There is no baseline yet.** `venture/docs/funnel.md` is still a template with its CAC blank,
  so the report will print "No baseline CAC was given" until the founder fills it in. That is the
  honest output, not an error.

## What the report is for

One page a week that answers four questions:

1. How many deals are in the pipeline, and where are they stuck?
2. Which segment is actually moving?
3. What does a customer cost through each channel?
4. Is any channel better than the one step 41 measured - and if not, why is it still getting
   money and time?

It is an internal report. It holds no prospect's name, no company name and no deal id.

## The format

The text comes from `formatPipelineReport`. The sample below uses **made-up deals and made-up
spend**, labelled as an illustration; the numbers are arithmetic, not evidence.

```text
Pipeline report, 2026-12-21.
Deals recorded: 9. A deal counts at every stage it has reached.

independent-retailer: 8 deal(s)
  first-contact -> reply: 3 of 8 (37.5%)
  reply -> call: 2 of 3 (66.7%)
  call -> pilot: 1 of 2 (50.0%)
  pilot -> won: 1 of 1 (100.0%)
  first contact -> won: 12.5%

accounting-firm: 1 deal(s)
  first-contact -> reply: 1 of 1 (100.0%)
  reply -> call: 0 of 1 (0.0%)
  call -> pilot: 0 of 0 (no data)
  pilot -> won: 0 of 0 (no data)
  first contact -> won: 0.0%

small-service-business: 0 deal(s)
  no deal has reached first contact, so there is no rate to show

CAC by channel
  referral: no spend was recorded for this channel, so its CAC is unknown, not zero
    No customer has been won through this channel yet, so there is no CAC to compare.
  outbound: PKR 10400.00 spent, 1 customer(s) won = PKR 10400.00 per customer
    CAC is PKR 10400.00, PKR 1400.00 above the step 41 baseline of PKR 9000.00. It gets no more money or time until it beats the baseline.
```

A quiet week looks like this, and it says so instead of showing zeros:

```text
Pipeline report, 2026-12-21.
Deals recorded: 0. A deal counts at every stage it has reached.

independent-retailer: 0 deal(s)
  no deal has reached first contact, so there is no rate to show

accounting-firm: 0 deal(s)
  no deal has reached first contact, so there is no rate to show

small-service-business: 0 deal(s)
  no deal has reached first contact, so there is no rate to show

CAC by channel
  no channel has a deal or a spend record

What the numbers cannot say
  - The pipeline is empty: no deal has been recorded yet, so every rate is blank, not zero.
  - No baseline CAC was given, so no channel is compared with step 41.
```

## What each number means

| Line | What it counts | How to read it |
| --- | --- | --- |
| Deals recorded | Every deal in the tracker for the period | Deals, not customers. A pilot is not a win. |
| `first-contact` count | Every deal, because every deal reached a first contact | This is the top of the funnel, not a count of messages sent. |
| `reply`, `call`, `pilot`, `won` counts | Deals that reached that stage **or beyond** | A deal at `pilot` is also a reply and a call. That is what makes the rate real. |
| A conversion rate | Deals at the later stage / deals at the earlier stage, four decimal places | `no data` means no deal reached the earlier stage. `0.0%` is a real zero: deals reached it and none moved on. |
| `first contact -> won` | Wins / first contacts | The overall rate. It is not revenue and not retention. |
| CAC | (money spent + the founder's time at their stated rate) / customers won | Rounded to the nearest minor unit. `null` when nobody was won, or when no spend was recorded. |
| Time | Minutes on the channel x the hourly rate the founder states | The rate is the founder's own number and must be written down before it is used. |
| Baseline comparison | CAC - baseline, and CAC / baseline in basis points | Negative is better. No ratio against a zero baseline. Two currencies are never compared. |
| Warnings | What the numbers cannot say | A channel with spend and no win, a win with no spend record, an empty pipeline, a missing baseline. |

**The rule that follows the baseline:** a channel that has not beaten the step 41 baseline gets no
more money or time. The baseline is not lowered to make a channel pass. If step 41 recorded no
baseline, the report says so and no channel is ranked - which is the state today.

## What the report must never do

- Show a blank number as zero. Unknown is `null` and prints "no data", with the reason.
- Name a prospect, a customer, a company or a deal id.
- Add two currencies into one figure, or compare them without a stated rate.
- Claim revenue, retention or LTV. All three are **PENDING** in `unit-economics.md`.
- Send anything. It drafts; the founder sends.

## The data it needs each week

| Input | Where it comes from | Who fills it |
| --- | --- | --- |
| Deals: id, segment, stage, channel, createdAt, wonAt | The tracker (`venture/docs/outreach.md`), with no personal details in Git | The founder, or the AI from the founder's notes |
| Spend: money, minutes and the hourly rate, per channel | The founder's own records | The founder |
| The baseline CAC | `venture/docs/funnel.md`, from step 41 | The founder - it is blank today |
| The as-of date | The run date | The schedule |

## The schedule: a design, not a deployment

**The cron string: `0 6 * * 1`** - 06:00 UTC every Monday.

Why Monday, and why that hour:

- The outreach cadence is day 0, day 4, day 11, then stop (`outreach.md`), so Monday's report
  covers everything sent up to that morning rather than a half-finished week.
- The report is read before the founder plans the week, so the week starts from the numbers.
- Cron Triggers fire in UTC. The founder converts 06:00 UTC to their own time once and writes the
  number down; do not assume a country.

**Where it would be wired, exactly:**

1. `venture/product/wrangler.pi.jsonc` (the staging Worker today) gains:
   ```jsonc
   "triggers": { "crons": ["0 6 * * 1"] }
   ```
2. `venture/product/deploy/pi-worker.ts` gains a `scheduled()` export next to its `fetch()`, which
   reads the week's deals and spend, calls `buildPipelineReport` and `formatPipelineReport`, and
   writes the text to the founder's approval queue.
3. A dedicated `venture/product/deploy/gtm-report.ts` is the cleaner option, modelled on
   `deploy/sandbox.ts`: its `scheduled()` refuses to run when its store is not configured, because
   an unconfigured Cron must do nothing rather than read a store it cannot identify.
4. The production Worker (`<venture>-prod`) gets the same triggers block when it exists. Staging
   first, one observed run, then production.

**What is true today, checked 22 Dec 2026:** `wrangler.pi.jsonc` has no `triggers` block,
`deploy/pi-worker.ts` has no `scheduled()` handler, and no deployment has run this report. The
tested part is the function: 26 tests on made-up deals, run with
`node --env-file=.env node_modules/vitest/vitest.mjs run test/gtm`.

**Deploying it is the founder's approval.** The AI writes the config and the handler; the founder
approves the deploy, and checks the first run against a week the founder counted by hand.

## The rule that no schedule can bend

**Every message to a real person is approved by the founder before it is sent.** That includes:

- the first message and both follow-ups, per prospect;
- any follow-up the report drafts from a stalled deal;
- any content drafted in the brand voice, before it is published;
- any message to an accountant, a firm or an association.

The scheduled worker may draft, queue and remind. It may not send, and no checklist result stands
in for a person's approval. A brand-voice pass is a quality gate, not a permission.

## The weekly rhythm

| When | What happens | Who |
| --- | --- | --- |
| Friday | Close the week: record spend and minutes per channel, and each deal's stage | Founder |
| Monday 06:00 UTC (design) | The report is built and queued | The Cron Trigger, once deployed |
| Monday morning | Read the report; approve or reject each drafted follow-up | Founder |
| Tuesday to Thursday | Send only what was approved; record replies | Founder |
| Any day | A channel that is worse than the baseline gets no more money or time | Founder |

## When the report and reality disagree

If the report says a channel is cheap because no spend was recorded, the spend record is wrong,
not the channel. If a deal is at `won` with no payment, the stage is wrong: a win is a signed order
form and the first payment. Fix the record, re-run, and note what changed - the report is only as
honest as the tracker behind it.
