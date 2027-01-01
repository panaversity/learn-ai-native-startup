# How the AI is kept from personal details

**For a buyer's data-protection lead. A draft: a lawyer hasn't read it.**

**What it does.** Before words go to the AI model, or into our search, a filter looks for names, addresses, phone numbers, email and account numbers, and puts a stand-in in their place, such as "Person 1". The real words stay in your own shop's records, and come back only in the answer to your own people.

**How good it is.** We tested it on 119 texts we made up:

| | Found |
| --- | --- |
| Personal details of all kinds | 86 of 100 |
| Names | 77 of 100 |

**So it misses about one in seven, and nearly one name in four.** It is weaker with names in capital letters, as bank lines have them, and in some languages. Your texts will differ from ours.

**What it isn't.** It doesn't make data anonymous, and it doesn't take away anybody's duties under the law. It is one layer. The others: a shop sees only its own records, the AI gets only what the task needs, and the provider's terms.

**What it doesn't cover**

- Photos of receipts never go to the model. They stay in our own store as evidence.
- Amounts, dates and suppliers stay, because the work needs them. Together they can point to a person.
- What your people's own AI app reads through our connector goes to that app, under your contract with its maker.

**If it is down,** the text doesn't go out unfiltered: the work waits.

**Where it runs:** beside our own service. No other company gets the text in order to filter it. The model in it is OpenAI's open Privacy Filter, a preview.

Who else handles data: `../security/subprocessors.md`. The full test: `../../product/docs/privacy-filter-eval.md`.
