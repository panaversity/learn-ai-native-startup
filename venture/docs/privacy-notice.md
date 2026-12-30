# Privacy notice: Ledger Desk pilot (DRAFT)

> **Draft by the co-founder (Claude), 13 Dec 2026, from `data-permission.md` and the step 24 review.** It is not legal advice. **A lawyer should read this notice and the pilot terms before any real customer data arrives.** The founder checks every line against what the product really does.

## What we collect

- **Udhaar entries:** a customer's first name or nickname, the amount, the date, and repayments. The shop owner sends them.
- **The owner's sign-in:** name, email and password. Only a hash of the password is kept, by Better Auth.
- **The owner's WhatsApp number**, to link it to their shop.
- **The owner's WhatsApp messages to Ledger Desk.** They are kept in the shop's own conversation store so the assistant can follow the conversation. (This corrects `data-permission.md`, which said messages are not stored in the product. See finding F11.)
- **Technical logs:** which tool ran, for which shop, when, and whether it worked. Never names or amounts.

We do not collect CNIC numbers, bank details, or anything about the shop's customers beyond a name and amounts.

## Why

To keep the shop's udhaar book, answer "kis ka kitna baaki hai", and close the month with the owner's confirmation.

## Where it is stored, and who processes it

| Service | What it sees | Where (check the founder's own account settings) |
| --- | --- | --- |
| Neon (database) | entries, sign-in data, links | the region chosen for the project (recorded as Singapore in `data-permission.md`) |
| Cloudflare (Workers, Durable Objects, Workflows) | everything passing through the app, and the conversation store | Cloudflare's network |
| Groq (the AI model, gpt-oss-120b) | each message the owner sends, to understand it | Groq's servers. **The founder must read Groq's current terms on data use and retention and record them here** |
| Meta (WhatsApp Business Platform) | messages between the owner and Ledger Desk | Meta's servers, under WhatsApp's terms |

## How long we keep it

During the pilot, and afterwards only if the shop continues. If the shop does not continue, or the owner asks, we delete the shop's records (the founder's choice "b", 12 Dec 2026). Conversation history is kept only for the pilot, and deleted together with the shop's records (the founder's "13a", 13 Dec 2026).

## Who can see it

- The shop's owner.
- The founder and the founding partner, for support only.
- No other shop: each shop's records are kept apart by the database itself (row-level security), and this is tested.

## Your choices

Ask for your records, or ask us to delete them, at any time: reply on WhatsApp or write to the founder. ❓ The founder adds the contact route.
