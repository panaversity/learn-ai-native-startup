# Defence 1 (step 06) - speaking cards

Drafted by the AI on 21 Dec 2026, from `step-06-measure-an-ai-worker/NOTES.md` and the
eval report. The defence is **up to five minutes, recorded, and yours**: read these,
change anything that is not how you would say it, and record in your own words.

## What the academy asks for

1. The worker running
2. One call from the trace, with its cost worked out aloud
3. One failed case, and what you changed
4. One thing the AI wrote that you changed or refused

## 1. The worker running (about 1 minute)

- Say what the worker does: reads one bank line, may call `lookupCategories`, answers
  with a chart code or `ASK`.
- Show it running: the tiny-worker tests (`npm test` - 76 passing) and the real eval
  output (`eval-report.md`), or the worker itself if you can show it live.
- Say the models: frontier `gemini-3.5-flash-lite`, economy `gemini-3.1-flash-lite`,
  judge `gemini-3.1-flash-lite`, on the free Gemini tier through its OpenAI-compatible
  endpoint.

## 2. One call from the trace, with its cost (about 1 minute)

Use the real numbers in the report and `results.json` (I recomputed them):

- Example: C03 on the frontier model - cost **$0.000333**.
- Work it out aloud: input tokens × $0.30 per million + output tokens × $2.50 per
  million = the case's cost in dollars (prices are in `src/prices.ts`, read 20 Dec).
- Say why it is micro-USD in code: integer micro-dollars cannot drift.
- Total: the eval's 40 calls cost about $0.0162 for both models combined
  ($0.005916 economy + $0.010298 frontier); the judge added $0.006346, billed
  separately and NOT part of cost per job.

## 3. One failed case, and what you changed (about 1.5 minutes)

Two honest options (pick one and tell it as it happened):

- **The 550B model that rejected every request.** What you changed: swapped the
  frontier tier for a model that answered a probe. What it taught: a failed call is
  an infrastructure error, not a wrong answer - the report counts it as an error.
- **C03 "6200 Rent" graded wrong although the code was right.** What you changed:
  nothing yet - you kept the strict check because the answer format is part of the
  contract, and logged it as an open question. Say plainly that this is still open.

## 4. One thing the AI wrote that you changed or refused (about 1 minute)

From your NOTES:

- The test's cost assertion first expected $0.003000; you checked the arithmetic and
  corrected the **test** to $0.005750, not the code.
- After the accountant's review you changed C04, C09 and C15 to `ASK` - C09 was your
  own call, C04 and C15 on her advice - and wrote who decided what.

## Before you record

- [ ] The "Done when" sentence in NOTES is confirmed as yours
- [ ] The stale held-out score is either re-run or said aloud as stale
- [ ] The accountant's original message is saved, or said aloud as founder-reported
- [ ] You have said each answer in your own words, not read these cards

Then put the link at the top of `step-06-measure-an-ai-worker/NOTES.md` and tag
`step-06-done` in GitHub Desktop.
