# Edge cases: the map of the moat

An edge case is a real situation that generic software gets wrong and your expert gets right. The suite is a map of your moat: every case is something a copycat would have to relearn from your expert, one close at a time.

- The cases live in `venture/product/evals/edge-cases.jsonl`, one JSON object per line.
- The loader and runner are in `venture/product/src/moat/edge-cases.ts`.
- Run the suite with `npx vitest run test/moat`.

> The examples in the JSONL today are **SYNTHETIC**: made-up rows labelled `SYNTHETIC`, shaped like a real case. They show the format only. They are not a customer's, and they are not evidence. The founder and the expert add the real cases below.

## The rule: what makes it a moat case

A case earns a place in the suite only when every line is true:

- [ ] It is a real situation: the expert saw it, or it happened in a real close (anonymized).
- [ ] Generic software gets it wrong: a plain model with no skills or memory would answer differently. Say why, in one line.
- [ ] The expert gets it right: a qualified professional gives the expected answer and can explain it.
- [ ] The expected answer is checkable: another person reading the case can say pass or fail.
- [ ] It carries no customer data and no real person's details: synthetic data shaped like the real case only.

A case that misses any line is a note, not a case.

## How a case is added

1. Bring an anonymized note from the expert or from a close. Never a customer's name, account or document.
2. Write the case with the expert, in their words, using the template below.
3. Make up data shaped like the real one (amounts, dates, references) and label it SYNTHETIC.
4. Ask the expert to confirm the expected answer and the source.
5. Add it as one line of JSON to `venture/product/evals/edge-cases.jsonl`.
6. Run `npx vitest run test/moat`. It names any bad line, and refuses an unapproved category or a draft case.
7. Run the suite on the worker. When the worker fails, the smallest fix goes into a skill or an approved KSoR procedure, the expert approves it, and the case stays as the proof.
8. Never delete a case because the worker fails it. Fix it, or leave it failing, visibly.

## The fields

| Field | What it holds | Who fills it |
| --- | --- | --- |
| `id` | A short stable name, e.g. `LD-001` | founder |
| `description` | The situation in one line | founder with expert |
| `input` | The bank line or input the worker sees | founder with expert |
| `expected` | The expert's answer, exactly | expert |
| `source` | `expert` (the expert's judgment) or `observed` (a real case) | expert |
| `domain_version` | The domain rules version the case was written against | founder |
| `category` | One of the approved categories below | founder |
| `draft` | `true` until the expert confirms it; the loader refuses a draft | founder |

## Template: one new case

Copy this, fill it, then ask the expert to sign the expected answer.

```text
id:             LD-___
description:    SYNTHETIC - ___ (what happened, in one line)
category:       ___ (one of the approved categories)
domain version: ___
source:         expert | observed
input (bank line or input):
  ___
expected (the expert's answer):
  ___
why generic software gets it wrong:
  ___
expert:         ___ (role, not a personal name)    date: ___
KSoR document or skill it becomes (if the worker fails): ___    version: ___
```

## Approved categories (founder)

List the categories you approve for the suite. The loader refuses anything else.

- [ ] ___
- [ ] ___
- [ ] ___

## The expert's real cases (founder and expert)

Keep this table as the index; the JSONL holds the machine-readable copy. At least twenty real cases before the suite counts as the moat map.

| id | category | source | domain version | worker result | KSoR doc or skill |
| --- | --- | --- | --- | --- | --- |
| ___ | ___ | ___ | ___ | pass / fail | ___ |

## What the suite reports (fill after each run)

- Date: ___
- Cases: ___ of ___ passing
- Plain model, no skills or memory: ___ of ___ passing
- Worker's second qualified model: ___ of ___ passing
- Failed cases that became a skill or a KSoR procedure: ___

## Open questions for the expert

- ___
