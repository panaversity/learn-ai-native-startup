# When something goes wrong

For whoever has to act, also at night, and also if they have never seen the code. Follow it from the top. **Stopping is always allowed. You can't break a shop's books with it.**

## Before you begin

1. **Write down the time.** Then each thing you do, with its time.
2. Open a terminal in `venture/product`, on the branch that is live. Set `BASE_URL` to our address.
3. What you need, and where it is. No secret is written here:

| You need | It is in | Who has it |
| --- | --- | --- |
| `OPS_SECRET`, for stopping | our password manager, "CloseBook production" *(open: the founder names it)* | *(open)* |
| Cloudflare: logs, going back | dash.cloudflare.com, with two-step sign-in | *(open)* |
| Neon: the database, restoring | console.neon.tech | *(open)* |
| The status page | *(open: where it is hosted)* | *(open)* |
| The shops' addresses | our password manager, "Customers". Never in this repo | *(open)* |
| A second person to call | our password manager, "Incident" | *(open)* |

**The three commands that matter:**

```bash
npm run stop -- stop all
```

```bash
npx wrangler tail --env production --format json > log.txt
```

```bash
npx wrangler rollback --env production
```

Stopping works without the database: we tried it. It stops new work. A step that runs now ends properly. If a month is still in our hands after an hour, go to chapter 3. Read-only pages stay open. `npm run stop -- start all` ends it, and `stop <company ID>` stops one shop.

## 1. The database can't be reached

- **You see:** the alarm `database`, or `/health` answers `{"ok":false,"part":"database"}`. Pages say "try again in a minute".
- **Find:** look at neonstatus.com and at the project in Neon. Is it Neon, is our plan used up, or was a password changed?
- **Stop:** nothing is needed. Without the database nobody is let in and nothing is booked. If it comes and goes, `stop all`.
- **Fix:** plan used up: raise it in Neon. Password: `npm run setup -- production` sets new ones. Neon itself down: wait. **Restore only if data is wrong or gone,** never because it is away: `restore-drill.md`. **How to tell, once it is back:** a month that was signed isn't `closed` in chapter 3's query, somebody's records from before the outage are missing, or `npm run check:restore` shows other counts than the last note. One of these: `stop all`, and restore into a new branch, never over the live one. None of them: don't restore.
- **Tell customers:** "We can't reach our records right now, and we are working on it. Nothing new is booked meanwhile. We will write again by [time], and check your month as soon as we are back." **If somebody asks whether their signature is safe, don't say yes yet.** Look first, once the database is back: chapter 3's query shows that month as `closed`.
- **Good when:** `/health` says `{"ok":true}` for half an hour. Messages go out by themselves. Then look at chapter 3: did a close lose its way?

## 2. Messages are late, or work was lost

- **You see:** `late_message` or `lost_work`. An owner says that no code or no question came.
- **Find:** `grep '"failed"' log.txt`. The word after `what` says which part. Is it email (Cloudflare's Email Service), WhatsApp (metastatus.com) or us?
- **Stop:** nothing. Messages wait and are sent once.
- **Fix:** nothing to send again by hand. Late messages are tried again, with longer pauses. Lost work is tried every three hours. If the cause is our code, go back.
- **Good when:** `npm run service-levels` counts no new late ones.

## 3. A close is stuck, failed, or can't be approved

- **You see:** `stuck_close`, `failed_close`, `unknown_result` or `no_approvals`.
- **Find:** the alarm's log line has the company ID. As the tables' owner:

```sql
SELECT job_id, status, why, correlation_id FROM jobs WHERE company_id = '...' ORDER BY started_at DESC LIMIT 5;
```

  Then `npm run trace -- <correlation_id> log.txt`. The last line shows where it stands.
- **Stop:** `npm run stop -- stop <company ID>`, if more than this month could be wrong.
- **Fix:**
  - **`unknown_result`: never post by hand, and never mark it as done.** The worker compares with the books and settles it itself. If it is still unknown after a day, compare the month's entries with the proposal, with a second person.
  - **Failed:** find out why first. The owner can then start it again. What was booked isn't booked twice.
  - **Refused approvals:** is the accountant still a member with the role `reviewer`? Is their link older than seven days? Did the month change since? Then a new approval is right.
- **Good when:** the month's status is `closed` or waits for a person.

## 4. The cost has jumped

- **You see:** `dear_jobs`, or a bill.
- **Find:** `npm run report`. Which work, and which shop? A long conversation, a new model, or somebody who is testing us?
- **Stop:** `stop <company ID>`. The budget of each shop also stops new work by itself.
- **Fix:** after a release, go back. If it is one conversation, see `docs/deletion.md`. Lower the budget in AI Gateway while you look.
- **Good when:** a job costs what it did last week.

## 5. Somebody may have seen another shop's data, or a release went wrong

- **You see:** a customer says so, a wall test fails, or trouble began within an hour of a release.
- **Stop, at once: `npm run stop -- stop all`.** Stopping leaves the pages open for reading. If the leak is there, also go back: `npx wrangler rollback --env production`. **After a change of Pi's version going back isn't possible:** `CLAUDE.md`.
- **Keep everything.** Delete no log and no row. Save `log.txt` outside the repo.
- **Find:** `npm run check:walls`. What was seen, whose, by whom, and from when to when? `access_log` and `audit` say who did what.
- **Fix:** a leaked key: make a new one, then take the old one out. For links, `LINK_SECRET` may hold two, `"new,old"`: open links still work, and you take the old one out a week later. Other secrets: `docs/deploy.md`.
- **Tell:** each shop whose data was seen, within the time the privacy notice promises. A lawyer says who else must know.
- **Lessons, not code:** if one shop's worker got worse after it learned something, `npm run learning -- rollback --company <shop>` puts the release before back, from the next job on. If code did it already, read why with `npm run learning -- list`.
- **Good when:** a test shows the hole, and it is closed.

## 6. Something at our own desk wasn't taken in time

- **You see:** `late_ticket`. One of our own workers called a person, and nobody pressed "I have it" in time.
- **Find:** `/desk`, signed in to our own company. The words of a report: `npm run feedback`.
- **Stop:** nothing, unless the report says that shops see each other's data. Then chapter 5.
- **Fix:** take it, or have somebody with the role `owner` take it. If the person it went to is away, that is the real fault: add a second one in our company.
- **Good when:** nothing on `/desk` is past its time.

## 7. No work may start, and it stays that way (the way by hand)

One object, the coordinator, says yes before any close starts (finding D8). If it is away, or everything is stopped for longer than a shop can wait, a person does the month's list. **Not tried yet with a person: rehearse it once with made-up data before the first pilot.**

- **You see:** starting a close fails in every shop, while pages still open.
- **Stop:** nothing. It has stopped already.
- **By hand, for each shop whose list is due:**
  1. Tell the owner and the accountant that this month's list comes from a person, and by which day.
  2. Open the shop's page `/bills` for the month, as somebody of the shop. It needs the database only. It has what is known so far. If it doesn't open, take the bank lines with `npm run export:company`, which writes down that it was used.
  3. Go through every payment that went out, account by account: bill here, no bill, or moved between the shop's own accounts. Ask the owner about the ones left, by phone.
  4. A second person checks the list against the bank statement: the number of payments and their sum.
  5. The accountant gets the list and does the books in their own way, as before CloseBook.
  6. Delete the exported folder.
- **Afterwards:** don't type the list into the database, and don't mark the month as closed. When work may start again, the owner starts the close and gives the same answers. Compare its list with the one made by hand, and write down each difference.
- **Good when:** a close starts in one shop, and then in the others.

## 8. A shop that left is still here

We promised to delete its books 90 days after it left. `npm run leave:company -- --overdue` names the shop, and `npm run leave:company -- --overdue --delete` deletes what is left of it. Keep the page it prints outside the database. Don't run it for a shop whose records a court or a lawyer told us to keep.

## Tell customers

**Within half an hour, also if you know little.** What they notice, whether their records are safe, what they should do, and when they hear from you next. Never guess a cause. Never name a shop.

```bash
npm run status -- trouble "Closes are slow today. Your records are safe, and nothing is booked twice. You need to do nothing. Next news at 15:00 UTC."
```

It writes `venture/status/index.html`. Put it online. When it is over: `npm run status -- working "..."`.

Email the shops that were really affected. For a shop with a deadline this week, call.

## Afterwards, within two days

One page, without blame: what happened, when we knew and how, what helped, what was missing here. **Change this page,** and write the test that would have found it.
