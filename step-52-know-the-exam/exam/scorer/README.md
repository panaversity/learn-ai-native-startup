# PCSF-F Scorer (Step 52)

The founder's small TypeScript tool for the practice-question part of step 52. It reads the answer keys in the step READMEs, scores the founder's own answers, and draws a seeded 35-question diagnostic.

It only reads the `### Answers` paragraphs and the `## Practice questions` text of steps 1 to 51. It never answers a question, never fills a founder-owned file, and never opens `step-54-timed-practice/mock-a/` or `mock-b/`.

## Set-up

Needs Node 24 (it runs the `.ts` files directly) and npm. From this folder (`step-52-know-the-exam/exam/scorer/`):

```text
npm install
npm test
npm run typecheck
```

Paths you pass on the command line are resolved relative to the repo root (the folder holding `step-01-...` through `step-54-...`). The commands find the repo root from their own location, so they work from this folder without extra options. `--root <path>` overrides it.

## Commands

### `npm run score`

Reads the `### Answers` section of every `step-NN-*/README.md` from step 1 to step 51 (step, question number, key, domain and objective) and the founder's answers in `step-52-know-the-exam/exam/my-answers.md`.

Writes `step-52-know-the-exam/exam/readiness.md` with:

- a short summary (overall questions answered and correct, steps complete / partial / missing, parse-problem counts),
- a table by step, with `missing` for every step with no answers,
- a table by domain and a table by objective,
- the list of missing steps,
- any parse problems (a malformed key row, a malformed answer line, or an answer for a question that does not exist).

Scoring rules: a choose-one question is right only when its letter matches; a choose-two question is right only when both letters match, in any order; an unanswered question counts as not right; a malformed line is reported, never guessed.

Options: `--answers <path>` (default `step-52-know-the-exam/exam/my-answers.md`), `--out <path>` (default `step-52-know-the-exam/exam/readiness.md`).

### Answer file format (`exam/my-answers.md`)

One line per question. The examples below are format illustrations only.

```text
7.3: A
7.2: B, D
```

- `<step>.<question>: <letter>` or `<step>.<question>: <letter>, <letter>`.
- Either order works for two letters; lowercase is normalised.
- Optional: a line under a `## Step 7` heading may give the question number alone (`3: A`), or the step may be written first on the line (`step-07 3: A`).
- Blank lines, lines starting with `#`, trailing `# comments`, HTML comments `<!-- ... -->`, and the skeleton's bold `TO BE WRITTEN BY THE FOUNDER` banner are ignored.
- Anything else is reported in `readiness.md` under "Parse problems" and is not scored.

### `npm run diagnostic -- --seed <seed>`

Draws 35 questions from the practice questions of steps 1 to 51 in the guide's domain counts for domains 1 to 8: **2, 4, 2, 17, 3, 2, 4, 1** (sum 35). It uses a small deterministic PRNG (FNV-1a seed hash + mulberry32, shuffled with Fisher-Yates), never `Math.random`.

Writes `step-52-know-the-exam/exam/diagnostic-<seed>-questions.md`:

- the question text and four options copied from the READMEs, renumbered 1 to 35,
- a short instruction header for a closed-book, 60-minute sitting,
- **no answers and no explanations**, and no source step numbers.

The same seed always gives the same questions in the same order. The seed must be 1 to 64 letters, digits, hyphens or underscores (default `1`); it is part of the file name.

Options: `--seed <seed>`, `--out <path>` (default `step-52-know-the-exam/exam/diagnostic-<seed>-questions.md`).

### `npm run score-diagnostic -- --seed <seed>`

Rebuilds the same seeded draw and scores the founder's answers to it by domain. It reads `step-52-know-the-exam/exam/diagnostic-<seed>-answers.md`, a plain-text file with one line per renumbered question:

```text
1: C
2: B, D
```

Blank lines, `#` comments and HTML comments are ignored; malformed or out-of-range lines are reported.

Writes `step-52-know-the-exam/exam/diagnostic-<seed>-score.md` with the overall result, a score-by-domain table, the missed questions' domains and objectives (never the answer letters), and any malformed lines. It also prints the domain scores to the terminal. The founder copies the result into their own `exam/diagnostic-1.md`.

Options: `--seed <seed>`, `--answers <path>`, `--out <path>` (default `step-52-know-the-exam/exam/diagnostic-<seed>-score.md`).

## Files

| File | Purpose |
| --- | --- |
| `src/keys.ts` | Parse the `### Answers` section of a step README into Zod-validated rows (`step`, `question`, `keys`, `domain`, `domainName`, `objective`, `objectiveTitle`); malformed rows become parse problems. |
| `src/answers.ts` | Parse the founder's answer lines (practice answers and diagnostic answers) with Zod; malformed lines are reported. |
| `src/letters.ts` | Shared A to D letter validation, sorting and comparison. |
| `src/score.ts` | Score by step, domain and objective; render and write `readiness.md`. |
| `src/diagnostic.ts` | Parse question blocks, draw the seeded diagnostic, write the questions file, score and write the diagnostic score file. |
| `src/cli.ts` | Command-line entry for the three scripts. |
| `test/` | Vitest tests: choose-one, choose-two in either order, missing step, malformed answer line, malformed answer-section row, domain counts, deterministic seed, and no answers leaking into the questions file. |

## What the tests cover

- **keys:** choose-one key, choose-two key normalised and sorted, malformed answer-section rows reported not guessed, missing answers section reported, domain/objective mismatch reported, duplicate question reported.
- **answers:** `step.question` lines, choose-two, optional step heading or prefix, malformed lines reported with line numbers, duplicates, comments ignored, out-of-range steps rejected.
- **score:** choose-one, choose-two in either order, both-or-nothing scoring, missing / partial / complete steps, domain and objective aggregation, malformed and unknown answers not counted, `readiness.md` contents, both files from a temporary repo.
- **diagnostic:** domain counts sum to 35 (2, 4, 2, 17, 3, 2, 4, 1), same seed gives the same set and order, different seed gives a different set, a too-small pool throws, question file has no answers or explanations, score by domain with choose-two all-or-nothing, and an integration check on the real steps 1 to 51.
