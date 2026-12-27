# Session template

Every AI session starts from files, not from a long chat.

## What each session reads first

1. `venture/product/CLAUDE.md` (the architecture and the rails)
2. `venture/product/spec.md` and `venture/product/docs/architecture.md`
3. The step's README and its `NOTES.md`
4. `venture/docs/decision-log.md` (recent rows)
5. The files it will change, and their tests

## The brief

- **Goal:** one sentence.
- **Done when:** one sentence that can be answered yes or no.
- **Constraints:** what must not change (a rail), what may (a default).

## What it records at the end

- Files changed, and why.
- Tests run, with their output.
- Decisions made (and who decided), appended to the decision log.
- What it could not verify, for the founder's review.
