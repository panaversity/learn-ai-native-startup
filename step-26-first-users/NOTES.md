# Step 26: First Users — Notes

**Done when:** two shops with a sponsor each and a signed contract of success have brought their own records in through the door on production, the walls between them hold when tried from outside, and three changes are logged with what each one did.

**Status on 2026-12-23:** **not done.** The part that needs no real people or accounts is ready. There is no deploy, no pilot, no sponsor and no iteration cycle. Nothing in this step is evidence yet.

## What was done

- **A shop can bring in its own records.** Until now it couldn't: a shop made on our own page had five accounts and no way to get a bank line in. Only the tests did that. Now the owner sends three files, the accountant checks them, and they come in through the door, whole or not at all.
- **What can be read in two ways is refused.** `03/04/2026` can be two days. If the lines don't lead from the first balance to the last, nothing comes in.
- **A wrong expense can be taken back,** once the accountant agrees. Both entries stay visible. This closes accepted risk A6.
- **"Tell us":** feedback in four kinds, with the role and the job's ID, and not who said it.
- **Production beside staging,** under other names for everything. `npm run check:deploy` compares the two and stops a wrong setting. `npm run migrate` runs each migration once and then checks the walls. `npm run check:walls` tries to get from one test shop into another, from outside.
- **For the pilots:** `venture/docs/contract-of-success.md`, `venture/docs/onboarding.md`, `venture/product/docs/deploy.md`, and empty formats in `venture/evidence/pilots/`.

The AI wrote all of this, and made the design choices, under the founder's general go-ahead.

## Tests

342 tests: 340 pass, and 2 are step 16's expected failures. Most of the new ones are in `test/pilot/`. The first of them were committed before the code, and failed then. The ones for the report and for both ledgers came after it.

**Broken on purpose:** twelve protections, one at a time. All twelve were noticed.

**A real run on a local server, with an empty database:** the migrations ran, and a second time did nothing. `check:walls` signed in two test people and held. Then a new shop invited an accountant, had a malformed file refused, sent a good one, and was told it was in. The month wasn't closed in this run. The tests do that part.

**Found on the way:** bringing records in would have counted as a job the AI did well, and an expense that was taken back would have stayed "accepted". Both would have made the weekly report look better than the truth.

**Found while preparing staging:** on Neon the tables' owner stands above row-level security, and in our tests it didn't. So somebody removed from one shop would have been out of all their shops. The tests now have such an owner. One of them failed first, and the tenth migration fixes it.

**`npm run setup`** ran twice against a local Postgres with passwords, with a stand-in for Cloudflare's command. It has never spoken to Cloudflare or Neon.

**A free demo,** since 2026-12-25: `npm run demo` closes a made-up month from sign-in to signature, with no account. See `venture/product/docs/demo.md`. It isn't production, and doesn't count as it.

**Found by the founder, in the first minute of using it:** every form on our own pages was refused in a real browser, sign-in too, since step 20. The tests made their own requests, so none of them saw it. A test in a real browser now does, and failed first.

## Screenshots of the demo

**The AI took these on 2026-12-25,** in a real browser on its own computer, with `npm run demo -- --local`. The shop and both people are made up, and a script played them. They show that the pages work. They aren't a pilot, and aren't production.

| Picture | What it shows |
| --- | --- |
| `local-1-sign-in.png` | Sign-in, with a code by email and no password |
| `local-2-new-shop.png` | A new shop's home page |
| `local-3-accountant-joined.png` | The accountant has accepted the invitation |
| `local-4-records.png` | The owner brings in a month: two balances and three files |
| `local-5-accountant-checks-records.png` | The accountant sees every line before it counts |
| `local-6-connect-an-ai-app.png` | What a person agrees to when they connect an AI app. Here it is a test app |
| `local-7-accountant-signs.png` | The month, ready to sign. Four lines stay open, because no expert has approved a rule yet |
| `local-8-signed-once.png` | The same link after signing: it works once |

**Still missing, for steps 22 and 23:** `claude.png` and `chatgpt.png`. They must come from the real apps, in the founder's own account.

## Known gaps

- **`check:walls` has only run against this computer.** The checklist asks for production.
- **`deploy.md` follows the makers' documentation.** Nobody has carried it out on a real account.
- **One bank account, one currency and 500 lines a month** for each shop. Ask before the contract.
- **The file's form is ours, not a bank's.** The first shops will need help to change theirs.
- **A name can slip through** the mask on feedback, so it never goes into Git.
- **Lesson 33.7 wasn't read:** the site can't be opened from the AI's computer.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8 | Tests, twelve deliberate breaks, a run on a local server |
| Completeness | 3 | No deploy, no shop, no cycle |
| Founder's judgment | 3 | The founder chose the offer. The other choices are the AI's |

## Open, and only the founder can do it

- [x] Predictions in step 25's notes, before the first shop
- [x] What we offer the first two shops: PKR 5,000 from the first day. How to ask, and what must be ready before we take papers or money: `venture/docs/pilot-offer.md`
- [ ] A person who reviews the code, a lawyer for the two texts, and a yes or no to each risk in `security-review.md`
- [ ] The accountant: approve the first rules, sign the review contract
- [ ] Run `npm run demo` on your own computer, go through it with Claude or ChatGPT, and take screenshots
- [ ] When a shop says yes: the seven steps and three commands in `venture/product/docs/deploy.md` for staging, and later for production
- [ ] Talk to five shops by 10 January 2027. The plan and the prediction are in `venture/docs/pilot-offer.md`
- [ ] Find two shops and a sponsor in each, and agree on the contract of success. Commit redacted copies
- [ ] Sit next to both while they start
- [ ] Each week, `week-NN.md`: your reading first, then the AI's
- [ ] Three cycles in `iteration-log.md`
- [ ] Argue this step's rows in the decision log
- [ ] Lesson 33.7
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-31, as the founder reports. Domains of misses: none
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
