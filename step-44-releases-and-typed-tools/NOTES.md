# Step 44: releases and typed tools

**Done when:** a lesson reaches a few jobs first, goes back by itself if people correct it more, goes back by hand in one command, and one repeated job is done by code without a model.

**Status:** built and tested. The canary's numbers, the choice of the typed tool and every "before and after" are open.

The book's lessons 36.5 to 36.9 and 37.5 couldn't be opened from here: **not read**.

## What was done

- **Releases:** `product/docs/releases.md`. A manifest with the lessons word for word, how each was gated, who approved it, and what was shared then. The database refuses a change to it, also from us.
- **The canary:** one job in ten of that shop. Code compares and takes it back. The Worker's login can take a canary back and nothing else: it can't promote.
- **By hand:** `npm run learning -- rollback --company <shop>`.
- **Promoting** runs the privacy canaries there and then, and reads each lesson again.
- **The typed tool:** `find_double_payments`, for the worker and the connector. Its spec is in `product/docs/typed-tools/`. **The AI wrote the spec, and step 44 asks the founder to.**
- **The budget and stop rules** came with step 43: $1 a month for each shop, and three empty dreams.
- `product/docs/learning-report.md`: only what was measured.

## Tests

- `product/test/learning/releases.test.ts`: 8. `doubles.test.ts`: 14.
- The golden sets have one more question each. **They weren't run: that needs a key.** So "the golden set before and after" is open.

## The comparison for one made-up shop

From the tests, with made-up judgements: 2 of 5 corrected with the release, 1 of 10 without. Code took it back and wrote that down as the reason. With 0 of 5 it stayed, and waited for a person.

## What surprised us

- For a small shop the canary is slow: thirty messages a month put three in it. The gate matters more.
- The typed tool saves about a cent a question. What it buys is an answer that is right each time.
- One index allows only one current release, so the old one must step down first, in the same transaction.

## Tenant isolation

- A release belongs to one shop, and another shop never gets it, not even when our code names the wrong shop. Tested.
- A test gives `recall` the other shop's lesson by name. Nothing comes back.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Going back | 9 | By code and by hand, tested. Never on staging |
| The canary's rule | 6 | Simple, and weak with few jobs. `releases.md` says so |
| The typed tool | 8 | Every line of its spec is a test. Nobody asked for it yet |
| Proof that learning pays | 1 | There is none |

## Open, and only the founder can do it

- [ ] Choose the canary's share and the rule for going back. Argue against the proposal first
- [ ] After real jobs: `repeats`, choose the activity, and write its spec yourself. Keep or drop `find_double_payments`
- [ ] With a key: `npm run eval:tools` before and after
- [ ] Walk through a bad release with your co-founder: who notices first, and what waits for you being awake?
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
