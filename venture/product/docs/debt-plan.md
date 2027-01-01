# Debt plan

**2026-12-25, by the AI, for the founder to argue.** On 2026-12-31 the founder went through a summary of the 18 findings and rejected none. The findings are in `debt-audit.md`.

**The rule for sorting:** would a customer feel it at 50 shops? Then now. Does a later step need it anyway? Then alongside. Otherwise we keep it, with a date.

## Fix now: sprint 1, done on 2026-12-25

| # | What changed | The test that failed first, in `test/debt/` |
| --- | --- | --- |
| D1 | Each failed try doubles the wait, from two minutes to six hours. Never given up, and tried at once when the person writes to us. The limit of twenty holds | "doesn't stand in the way of other people's messages", "is tried again less and less often" |
| D2 | All lines in one statement: 607 connections became fewer than 12 | "takes 300 bank lines" |
| D3 | All entries in one statement: 302 statements became fewer than 6 | "posts 300 entries" |
| D4 | The month is read once: 16 connections became 4 | "a month's report" |
| D5 | The sweep gives each shop to the queue | "the ten-minute sweep" |
| D6 | A month too large is refused before anybody is asked | "a month too large" |
| D17 | Actions named by exact commit. CI runs on every push and pull request, with the walls and the tool eval as steps of their own | None: it is a setting |

The migration, `011_retry_later.sql`, adds two columns with constant values. That doesn't rewrite the table, and the code before it goes on working. **It wasn't tested on a Neon branch from production, because there is no production.**

## Fix in parallel

| # | Sprint | With |
| --- | --- | --- |
| D9 Three connections for one read | 2 | Done in step 35: two, and a full database is asked again. `load-report.md` |
| D7 Nobody hears about lost work | 2 | Done in step 35: it rings, and the work is tried every three hours |
| D15 A budget in dollars | 2 | Done in step 29 |
| D16 Nothing is deleted | 2 | Done in step 30, and by age on 2026-12-31. Old chats still need a person to run a script |
| D18 The lab ships with the product | 2 | Done in step 29: it is in `lab/`, with its own settings |
| D12 Recorded answers | 3 | As soon as there is a key: about a dollar |
| D13 One real email, one real message | 3 | Staging |

## Acceptable debt

| # | Why we keep it | Look again | What makes it urgent sooner |
| --- | --- | --- | --- |
| D8 One coordinator | The founder's reason: it is our own stop switch. If it fails, work waits and nothing is wrong. The way by hand is in `runbook.md`, chapter 7 | 2027-06-30 | 200 shops |
| D10 No index by month | The founder's reason: it is for far more data than a pilot has. 2 ms, measured | 2027-06-30 | A shop's month takes over 50 ms in the traces of step 35 |
| D14 No large index without a stop | The founder's reason: the same as D10. No table is large | 2027-06-30 | A table with a million rows |

**The founder's argument, 2026-12-31:** three of the four can wait. D11 couldn't, and is fixed: our shops have one to three branches and often two bank accounts, and the first slice looks for payments without a bill. With one of two accounts, half the payments would be missing and nobody would see it.

## Fixed after the founder's argument

| # | What changed | The test that failed first, in `test/pilot/records.test.ts` |
| --- | --- | --- |
| D11 | A shop brings in up to four bank accounts for a month, each with its own lines and balances. We ask how many there are, and refuse if one is missing. Each is checked by itself. The next month needs the same ones | "a shop with two bank accounts" |

**What D11 doesn't do yet:**

- The books still have one bank account, which holds the sum of them. The accountant sees each one's balances and lines when the records come in, and the sum at the close.
- Money moved between two accounts is pointed out in the question, and never booked by itself. Both lines go to the accountant.
- An account nobody tells us about in the first month can't be noticed. That is why the page and the first talk ask for the number.
- Lines that come through the bank feed don't say which account they are from. The feed isn't used in the pilot.
- Cash isn't in it.

## How to block a merge to `main`

**Done by the founder on 2026-12-31, and tried the same day:** a pull request with a failing test was blocked. Only the owner of the repository can do it, once:

1. On GitHub: **Settings → Rules → Rulesets → New branch ruleset**.
2. Name it `main`, set it to **Active**, and under **Target branches** add the default branch.
3. Tick **Require a pull request before merging** and **Require status checks to pass**.
4. Under the second, add the check with the name **check**. It is in the list after it has run once.
5. **Create.** Then open a pull request with a broken test, and see that the button stays grey.

If you sync your fork with the academy, use a pull request for that too. Nobody may bypass the rule, the founder included.
