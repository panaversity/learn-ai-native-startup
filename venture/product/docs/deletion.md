# Deleting a shop's data

What we can delete, how we show it, and what we can't. Every place the data is: `stores.md`.

## How a customer asks

- **One conversation:** the member, by email or in the chat. We check that it is theirs: they give the day and what it was about, and we answer to their account's address.
- **The whole shop:** an owner, signed in to the address we know. With two owners, both must agree.
- **What we promise about time:** *(open: the founder and a lawyer. The draft privacy notice may not promise less than the law does where the shop is)*

**When a shop leaves, two things happen (the founder, 2026-12-31):**

1. Within 30 days of asking: `npm run leave:company -- --company <ID> --asked-by owner --handed-over`. Its chats, feedback, access log, sign-ins, apps, numbers and keys go. Nobody can open it any more. The words people wrote in a chat go from the proposals too.
2. Its books, bills, approvals and closes stay apart for 90 days, as evidence if there is a dispute, **also when the owner asks us to delete them.** Then `npm run leave:company -- --overdue` names the shop, and with `--delete` the rest goes. A person must run it, and an alarm goes to `ALERT_EMAIL` when it is due. An accountant's unfinished draft of a review goes then as well.

`delete:company` deletes everything at once. It is for made-up shops, and for a lawyer's or a court's order.

There is no button for it yet. A person here runs a script, so a stolen session can't delete a shop.

## What we do

| | One conversation | The whole shop |
| --- | --- | --- |
| Command | `npm run delete:conversation -- --company <ID> --conversation <ID> --asked-by member` | `npm run delete:company -- --company <ID> --asked-by owner --handed-over` |
| Before | nothing in it may wait for a decision | the shop has its copy: `npm run export:company -- --company <ID> --to <folder>` |
| Goes | messages, answers, tool results, notes, photos no entry rests on, the worker's memory of it, expenses that were never booked | everything, sign-ins too, except for people who are in another shop |
| Stays | entries in the books, their receipts, the bills sent for a payment, the approvals, and that something was decided, without its words | the record of the deletion |

1. The plan is written in `erasures`: which conversations, processes and files. Only the tables' owner can write one, and the Worker deletes nothing without one. So neither the ops key nor the Worker's login is enough.
2. New work for the shop stops.
3. Processes, conversations, drafts and files go, then the rows.
4. **Every store is looked at again.** Only when nothing is left does the record say that it is done.
5. The record is printed: for each store, what was found and what is left. Keep it outside the database.

If it breaks off, run the same command again. It goes on with the same plan.

**The case file isn't rewritten in silence.** People's words are replaced by `[erased]`, and a new record says when and at whose request. Its shape, its times, its decisions and their IDs stay.

## How long we keep what

**The founder decided these periods on 2026-12-31.** `migrations/026_kept_for.sql` sets them in every new database. A lawyer and the accountant haven't looked at them yet. `placeholders` is 30 days, set by the AI in step 31.

What goes by itself leaves a line in the shop's access log: which kind, how many and when, and never what it said. For the access log's own lines, only our server log says so.

**One kind isn't automatic yet:** `conversations`. The founder wants all of it to be. Deleting a chat needs the tables' owner's login, which the Worker doesn't have on purpose, so a person runs a script each month. Once there is a real server, that script must run on a schedule somewhere that may hold that login.

| Class | What goes | How | Kept for |
| --- | --- | --- | --- |
| `conversations` | A chat nobody has used for that long | a person runs `npm run expire:conversations`, monthly | **90 days** |
| `messages` | The words of messages already sent. The line stays, so nothing is sent twice | by itself, every ten minutes | **90 days** |
| `feedback` | What people told us | by itself | **90 days** |
| `access_log` | Who got in, and what changed | by itself | **1 year** |
| `sign_ins` | Ended sessions with their internet addresses, and unused codes | by itself, once a day | **30 days** |
| Books, receipts, approvals, the audit, case files | **Never by date** | with the shop | The law says who keeps them, and for how long. After a shop leaves: **90 days** from the day it has its copy (the founder, 2026-12-31), until a lawyer and the accountant say what the law asks. `leave:company` counts the days |
| Usage | Never by date | with the shop | until an invoice can't be questioned any more |

Change one with `npm run retention -- --class feedback --days 365`. At least 30 days, and `--days never` stops it. It needs the tables' owner's login, and the decision shows in every owner's access log. **What has gone can't come back.**

An auditor or a court may order that something is kept. Then don't run the script, and write down why.

## What deletion doesn't cover

- **Neon's history.** Neon can bring the database back to an earlier moment, for as long as the plan keeps it. Deleted rows are in there until that time has passed. **After any restore, run every deletion since that moment again,** from the records kept outside.
- **Claude.** Anthropic may keep what was sent for as long as its commercial terms say. We can't call it back.
- **WhatsApp.** The person has the chat on their phone, and Meta keeps what its terms allow. We can't delete either.
- **Email,** in the inbox it went to. **AI apps:** the answers they got from us are in the person's own chats there.
- **AI Gateway's counts,** until somebody deletes them in the dashboard: filter by `company`. They hold no words.
- **Logs,** for up to 7 days: IDs and counts. **Queue messages,** for up to 4 days.
- **The harness.** We delete all that Pi keeps in a conversation's object. Cloudflare can also restore an object to a moment in the last 30 days. We have no tool that does so, and we can't switch it off.
- **Refusals that belong to no proposal.** They stay in the audit until the shop goes. They hold an ID and our own words.
- **The export has no photos.** It lists their fingerprints. Until a shop can download them itself, we would have to fetch them by hand.

## Tested

`test/deletion.test.ts`, on made-up shops: it looks into each store itself and doesn't rely on the script's report. **Not yet run on a Neon branch, or on real Cloudflare:** there is no account.
