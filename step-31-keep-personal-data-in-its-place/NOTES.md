# Step 31: Keep Personal Data in Its Place — Notes

**Done when:** a made-up name, phone number, email and account planted in a customer's words are found in nothing that goes to a model, a log or our own feedback list, and nothing goes unchecked while the filter is down.

**Status on 2026-12-25:** built, and measured on this computer with the real model. Not on Cloudflare: a container needs the paid plan, and there is no account. **The actions and thresholds are the AI's proposal: the step asks the founder to choose them.**

## What was done

- **The flows:** `venture/product/docs/personal-data-flows.md`.
- **The filter service:** `venture/product/privacy-filter/`, with a `Dockerfile` that puts the weights in the image. The image wasn't built: this computer runs no Docker service.
- **The module:** `venture/product/src/privacy/`. The model works with `[PERSON_1]`, and code puts the real name into the books from our own table, which is walled, deleted with its chat, and emptied after 30 days.
- **The measurement:** `venture/product/docs/privacy-filter-eval.md`. It finds 80% of personal parts and 74% of names.
- **The canaries:** `venture/product/test/privacy/`, in CI.
- **A check before a commit:** `venture/toolkit/privacy-check/`. On this step's own files it found one thing, a pattern in the check itself.

## Three ways we expected it to fail

Written by the AI from the model's page, before measuring: names in capital letters in bank lines, names in other scripts, and shops named after people. All three happened.

**What surprised us:**

- The library ignores the version we asked for in one place, and gives no positions. So we load the files ourselves and work out each position, and a text that wasn't read to its end is an error.
- The model marks half words and the ends of amounts. A mark now grows to whole words, and never takes an amount or a date.
- A tool may have done its work when the filter goes down. Its answer is then held back, and the model is told not to run it again.

**Added on 2026-12-31, the founder's choice:** each owner keeps a list of names to hide on `/names`, and code hides them wherever they stand. The filter is the backup, now at 0.05 for conversations.

## Known gaps

- **Photos aren't filtered.** A name on a receipt reaches the model.
- **In the cloud it isn't connected.** Without it the worker takes no message there, and `npm run check:deploy` stops the deploy.
- The free demo uses only the rules, unless the filter is started too.
- The worker's accuracy with and without masking isn't measured: that needs a key.
- The lessons and the model card weren't read: those sites can't be opened from the AI's computer. The model's own page was.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| The measurement | 8 | The real model, 119 texts, every miss listed. All made up |
| Failing closed | 8 | Three flows, and mutations that open them are caught |
| Protection | 5 | One name in four gets through |
| In the cloud | 1 | Nothing yet |

## Open, and only the founder can do it

- [ ] **Go through the flows table and choose each action, with your reason.** Then the two hardest in the decision log
- [ ] **Which mistake costs more in each flow:** a missed name, or a shop's name hidden? Then the threshold
- [ ] How long can a placeholder be turned back? 30 days is a guess
- [ ] Defend one "pass" and one "mask" against a privacy reviewer: instruction 7
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
