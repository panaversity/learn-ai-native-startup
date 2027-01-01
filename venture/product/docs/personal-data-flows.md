# Where personal data goes

Every way in which a customer's words leave us, or are kept longer than the job needs. Checked in the code on 2026-12-25.

**The founder decided on 2026-12-31** what happens to conversations, feedback and photos, how careful the filter is, and how long a name can be put back. The rows "not affected" below that carry no choice of theirs are the AI's proposal, and each can be changed in one line of `src/privacy/privacy.ts`.

- **pass:** it goes as it is
- **mask:** `[PRIVATE_PERSON]` stands in its place, and nobody can turn it back
- **mask and restore:** `[PERSON_1]` stands in its place. The name stays in our database, and only code puts it back
- **route:** only a model allowed for that kind of data gets it
- **refuse:** it doesn't go

| Flow | What goes | Personal data in it | Does the other side need it? | Action | If the filter is down |
| --- | --- | --- | --- | --- | --- |
| `converse` | To the model: the owner's words, our tools' answers, the reviewer's note | names, phone numbers, accounts | It must see that a payment was wages, not whose | mask and restore | A message isn't taken, and the owner is asked to try again. A tool's answer is held back. A decision goes on without the reviewer's words |
| `feedback` | To a model, which only sorts it by urgency (`internal-workers.md`). We ourselves read it once a week, with the names, from a column that the Worker can write and can't read | whatever they type | The model: no. We: yes, to know whom to ask | mask | Not kept, and the person is told |
| Photos of receipts and bills | Nowhere. They stay in our own store, under the shop's key, as evidence. The owner types the supplier, the date and the amount | names, card endings, addresses | No: those three are enough | refuse | not affected |
| Our logs and traces | IDs, counts and codes | none: no words are logged (`src/log.ts`) | No | refuse | not affected |
| AI Gateway's log | Counts. The words are switched off for each call | none | No | refuse | not affected |
| The person's own AI app, through the connector | What its owner may see in the books | names in bank lines | It is their own data, in an app they chose | pass | not affected |
| Webhooks and a shop's own programs | IDs, months and totals | none | No | refuse | not affected |
| WhatsApp and email | An answer to the person who asked | what they told us themselves | Yes | pass | not affected |
| The accountant's review page | The month | names in bank lines | Yes: they sign for it | pass | not affected |
| Eval sets | Made-up texts only | none | No | refuse | not affected |
| `search` | To the embedder, in our own Cloudflare account: a shop's documents and the questions about them | names of staff | No: a meaning doesn't need them | mask | A document waits and is tried again for some hours. A question is searched by its words, inside our own database |
| The text of those documents | Stays in our database, whole, so that a quote is exact | names of staff | It is their own paper | pass. In a chat the quote goes through `converse` | not affected |
| `learn` | What happened in a finished job, kept to learn from: what was asked, what the worker did, what people said. And from there to the model that dreams, and into memory | names in requests, answers and bank lines | No: a lesson is about the shop, never a person | mask | The job waits, and is written down when the filter is back |
| Memory | Lessons made from the row above. One that holds something about a person is refused in code (`src/learning/rules.ts`) | none that the filter finds | No | mask | not affected |

Dates and links aren't hidden from the model: it can't match a payment without its date.

**The founder's reason for `converse`:** a name is hidden before it goes to the model, so that it doesn't reach Anthropic, and the real one comes back in the books, or the accountant wouldn't know who was paid. **On one condition, before the pilot:** the filter finds only 74 of 100 names, so it must find more, or a person must be asked about what it isn't sure of. And the privacy notice says plainly that it misses some. **What we did about it, also the founder's choice:** first a list of names that each owner keeps on `/names`, and the filter behind it, set to hide at less doubt (0.05).

**How long we can turn a placeholder back:** 30 days after it was last used (`KEEP_DAYS`), the founder's choice of 2026-12-31: the list behind it is personal data itself. After that an old chat shows `[PERSON_1]`. The entry in the books keeps the name.

## What this doesn't promise

- It is **one layer, and it misses things**. The data isn't anonymous, and we never say so. What it misses: `privacy-filter-eval.md`.
- **A photo that a person gives to their own ChatGPT or Claude** is seen there. We don't get it that way, and can't stop it.
- Someone who knows the shop can still guess who `[PERSON_1]` is from the date and the amount.
- On the founder's own computer, with made-up shops, it runs with only the rules unless `PRIVACY_FILTER_URL` is set.

## In the cloud

`privacy-filter/` is a container with the weights inside. On a public address without it, **the worker takes no message at all**: that is meant, and `npm run check:deploy` says so before. What is left to do needs a Cloudflare account on the paid plan:

1. Put the model's commit in `MODEL_REVISION`, the same one that was measured.
2. Bind the container beside the Worker, on staging first. Start with `standard-1` (4 GB), and measure its memory, its start and its cost.
3. Send the Worker's question there in `ask`, in `src/privacy/filter.ts`. It must never get a public address.

**To QuickBooks, for a shop that chose it (step 45):** the entries of its own books go into its own company there: amounts, accounts, and our description with the supplier's name. No chat, no person's name from us. The owner connected it. Nothing goes there for other shops.
