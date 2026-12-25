# Outreach

Who is due a message, what it says, and how far people came. **Nothing here can send.** A person does.

## What is in Git

`tracker.csv` holds an ID, a segment, days, counts and minutes. **Never a name, an address, a number or a note.** The program refuses the whole file if a line holds anything else. Who P001 is stands in your own list, outside this repo.

| Column | |
| --- | --- |
| `id` | `P001` |
| `segment` | `accountant` or `retailer` |
| `experiment` | `E01` |
| `messages` | 0 to 3: how many we sent |
| `first_on`, `last_on` | days of the first and the last message |
| `reached` | the furthest step: listed, written, replied, talked, trying, paying |
| `status` | `open`, `no`, or `stop` if they asked us not to write |
| `minutes` | our own time for this person, everything together |

## The routine

1. GitHub looks on Monday, Wednesday and Friday, and lists the IDs that are due (`.github/workflows/outreach.yml`). It runs on the main branch only.
2. `npm run outreach -- draft`. Read every text.
3. `npm run outreach -- approve`. It works only at a keyboard, so no AI and no schedule can do it. `approved.log` keeps the day, the IDs and the text's fingerprint.
4. Put in the names and send, one by one, from your own mail.
5. Write into the tracker what happened.

At most two reminders, after 4 and 10 days, and ten people a batch. An answer of any kind ends the messages.

## What we publish

One piece a week, each in `content/`. **An AI drafts it, a person approves the exact words and puts it out.**

```text
---
id: C03
segment: accountant          (or retailer, or everyone)
due: 2027-01-22
claims:
- the exact words in the text | the file under venture/ that proves them
---
The text.
```

1. Monday's report shows what is due and what is late.
2. In Claude Code or Codex: *"Draft piece C03 for accountants in our brand voice, from something our tests or our real results show. Run the content check."*
3. `npm run content -- check` stops a claim without a proof, a number outside the claims, and words such as "certified" or "trusted by". **It can't tell whether the file really proves the claim. Open it.**
4. `npm run content -- approve C03`, at a keyboard. Change a word, and it needs a new yes.
5. Publish it yourself.

## Channels

`channels.json` says which experiment belongs to which channel, and what it cost. `npm run pipeline` compares them with the baseline of step 41.

## Before the first message

**Look up the rules on unasked messages** where you are and where they are: whether you may write to a business, to a person in it, and to a sole trader, who may count as a private person. Also what must stand in the message, and how long you may keep an address. Ask the data protection authority's page or a lawyer. The AI doesn't know your country, and didn't guess.
