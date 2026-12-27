# Data permission

Draft, 19 Dec 2026, for the founder and each pilot customer. No customer name is ever written here.

## The data the slice touches

| Data | Why | Where it is stored | Who can see it | How long |
| --- | --- | --- | --- | --- |
| Receipts (photos, PDFs) | To record the expense and keep evidence | R2 under the company's key (deploy); a hash in Neon | Members of that company, by role; the reviewer sees what they sign | Until the customer deletes it (step 30) |
| Bank lines and transactions | To match and close the month | Neon, row-level security by company | Same | Same |
| Entries posted | The books | Neon (the door's port) | Same | 7 years suggested, the customer decides |
| Messages (WhatsApp, chat) | To act on what the owner says | The conversation's Durable Object; the case file for what matters | Same | The customer decides |
| Decisions and evidence rows | The audit trail | Neon, append-only | Same | As the books |
| Approval records | Who approved what, when | Neon | Same | As the books |

Never in the repo: a customer's records, a person's details, raw notes, keys. Tests use made-up data.

## The permission request (send this to a pilot customer)

> We would like to keep your shop's books for the pilot, using the documents you send us (receipts,
> bank statements) and the entries we prepare. They stay in our database, readable only by your company's
> people and by the reviewer you name. We never publish them or share them with another customer. You can
> see, correct and delete them, and we will delete them when you ask. May we use them for the pilot, from
> [date] to [date]?

## The customer's reply

Paste a REDACTED copy here (names, signatures and contact details removed) or write "pending". Never the
original in this repo; the signed original stays in the private encrypted folder.

- Pilot 1: pending
- Pilot 2: pending
- Pilot 3: pending
