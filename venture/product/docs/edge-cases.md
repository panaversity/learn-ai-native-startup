# Edge cases

**25 cases, 0 confirmed by an expert.** They stand in `test/edge-cases/cases.ts`.

**This isn't our moat yet.** An AI wrote all of them, so a rival's AI can write them too. A case becomes ours when an expert met it in a real close, says what is right in their own words, and we made it unrecognizable. Step 45 asks for twenty of those.

## What the tests hold

- Our code books nothing wrongly in any case. What isn't certain goes to the owner or the accountant.
- What it does today is written down for each case, so that a change shows.
- They run on every push, without a key.

## What it does today

| | Cases |
| --- | --- |
| Books it, as the draft says | 2 |
| Goes to a person, and the draft says the same person | 14 |
| Asks the owner, where the draft says that only the accountant can settle it | 9 |

The last row is where approved rules would help: a rule could send a loan, tax or a large purchase straight to the accountant.

**Against a plain model: not measured.** `npm run eval:edge` asks one, and needs a key. Only cases that an expert confirmed would count.

## Add a case

1. A correction, a question that took long, or a session with the expert shows one. `npm run learning -- repeats` and the notes that reviewers leave are a start.
2. The founder writes it down outside the repo. Then change the amounts, the names, the dates and the trade, so that the shop wouldn't know itself.
3. The expert says what is right, and why a general tool gets it wrong.
4. Add it to `cases.ts`. Run the test, and write what our code does now under `today`.
5. If our code does less than is right, the expert writes a rule in `venture/ksor/`, and approves it there. A skill that uses it names the document and its version. Then `today` moves.
6. Fill in `confirmed`: the day, and the rule. Never do this for the expert.
