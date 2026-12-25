# How the worker learns

What may become a lesson is in `learning-rules.md`. This page says how it runs. **It is off** until the founder dates those rules and sets `LEARNING` to `on`.

| Part | Where | What it holds to |
| --- | --- | --- |
| Experience | `src/learning/experience.ts`, every ten minutes for each shop | One row for each finished job, made by code from the records, after the privacy filter. One in five is held out. This part is always on |
| Dream | `src/learning/dream.ts`, a Workflow, Mondays | Reads one shop's rows, and writes candidates. The database refuses it a write to memory |
| Checks | `src/learning/rules.ts` | Code refuses a candidate with too little evidence, and one that speaks of power, money, links or people |
| Gate | `evals/lessons/`, Promptfoo | Held-out cases with and without the lesson, then a judge. `verdict` decides, in code |
| Memory | `src/learning/memory.ts`, table `memory` with pgvector | Written only by a person's own run. The shop first, then the nearest in meaning |

**Why Promptfoo doesn't run in the Workflow:** it needs Node, and a Worker isn't that. So the Workflow stops at the candidate and a person starts the gate. That also keeps the gate out of reach of the part that proposes.

## A week

Set `OWNER_URL` and, for the gate, `ANTHROPIC_API_KEY` in `.env`. `--company` names the shop each time.

1. `npm run learning -- list`: what was proposed, from how many jobs, and what code refused and why.
2. `npm run learning -- prepare`, `npm run eval:lessons`, `npm run learning -- record`.
3. `npm run learning -- approve --id <candidate>`, or leave it. The worker still doesn't read it.
4. `release --why "..."`, `compare`, then `promote` or `rollback`: `releases.md`.
5. `retire --id` takes a lesson back. `go-on` lets a shop dream again after three empty dreams. `draft --id` prints a way of working for the expert. We never put it in the KSoR.
`npm run learning -- repeats` shows what a shop's worker does again and again, and what it costs: the start of a typed tool (`typed-tools/`).

A real shop's cases are its data: put them in `evals/lessons/.cases/<shop>.jsonl`, which Git ignores. Take them from held-out jobs, or write them.

## What it can't do

- It doesn't know that a lesson went out of date. A person retires it.
- A pattern in code finds words of power, not every way to say them. The door is what holds: a lesson gives no right to anything.
- Without the embedder a lesson is found only by a word it shares.
