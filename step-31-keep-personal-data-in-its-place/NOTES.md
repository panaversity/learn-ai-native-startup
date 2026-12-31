# Step 31: Keep Personal Data in Its Place — Notes

**Done when:** a made-up name, phone number, email and account planted in a customer's words are found in nothing that goes to a model, a log or our own feedback list, and nothing goes unchecked while the filter is down.

**Status on 2026-12-25:** built, and measured on this computer with the real model. Not on Cloudflare: a container needs the paid plan, and there is no account. The founder chose the actions and the thresholds on 2026-12-31.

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

- **Nothing filters a picture.** So the model gets no photos, the founder's choice of 2026-12-31. The owner types the supplier, the date and the amount.
- **In the cloud it isn't connected.** Without it the worker takes no message there, and `npm run check:deploy` stops the deploy.
- The free demo uses only the rules, unless the filter is started too.
- The worker's accuracy with and without masking isn't measured: that needs a key.
- The lessons and the model card weren't read: those sites can't be opened from the AI's computer. The model's own page was.

## The privacy reviewer's questions (instruction 7)

*The founder's answers, sent in Roman Urdu on 2026-12-31, in the AI's short translation.*

1. **You hide names in the chat and show them on the photo. What is the use?** In the pilot no photo goes to the AI. The owner types the amount, so the provider gets no name or card number from it. The photo is only evidence in our store, under the shop's key, and the notice says so. *Reviewer: accepted. It became true with this step's change, and a canary test checks it.*
2. **Hiding names will make the AI worse.** The evaluation says plainly under "Not measured" that the worker's accuracy with masking isn't measured, so we don't claim that it makes no difference. What is measured is written down, with the gap for Arabic letters. Names come back from our database by code, and not from the model. *Reviewer: accepted. The open measurement stays a gap.*
3. **Is the data anonymous?** No. It is masked, or pseudonymized. The filter's own page says that it isn't a tool for anonymizing. We can show canary tests and the measured recall. *Reviewer: accepted.*

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| The measurement | 8 | The real model, 119 texts, every miss listed. All made up |
| Failing closed | 8 | Three flows, and mutations that open them are caught |
| Protection | 5 | One name in four gets through |
| In the cloud | 1 | Nothing yet |

## Open, and only the founder can do it

- [x] **Go through the flows table and choose each action, with your reason.** Then the two hardest in the decision log
- [x] **Which mistake costs more in each flow:** a missed name, or a shop's name hidden? Then the threshold
- [x] How long can a placeholder be turned back? 30 days, 2026-12-31
- [x] Defend one "pass" and one "mask" against a privacy reviewer: instruction 7
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-31, as the founder reports. Domains of misses: none
- [x] What I would do differently: first write the list of all flows with their actions, then measure the filter, then plant the canaries. For photos of bills, the rule "not to the AI" from the start, and a separate plan for filtering pictures

## Reflection

*The founder's words, sent in Roman Urdu on 2026-12-31 and translated by the AI.*

- What I learned: personal data must be kept away from every place that doesn't need it: the model's provider, logs, eval sets. And "masked" doesn't mean anonymous. It is pseudonymous.
- What was hard and how I got past it: the photo of a bill. It holds a name, but sending it is easy for the owner. For the pilot I chose that the owner types the amount, and the photo is kept only as evidence in R2.
- What I will learn next on my own: to fill in the "Not measured" part of `privacy-filter-eval.md`: how well the worker does with masking, and how many names in Arabic letters and in capitals are found.
