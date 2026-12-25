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

## Before the first message

**Look up the rules on unasked messages** where you are and where they are: whether you may write to a business, to a person in it, and to a sole trader, who may count as a private person. Also what must stand in the message, and how long you may keep an address. Ask the data protection authority's page or a lawyer. The AI doesn't know your country, and didn't guess.
