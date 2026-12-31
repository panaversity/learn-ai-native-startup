# Step 24: Security Review Before Any User — Notes

**Defence 3 video:** *not recorded yet. The founder's own voice, up to five minutes.*

**Done when:** every way we could think of to read another shop's books, sign without the accountant or spend our money has a test that fails without its fix, or a written reason and a date, and a person who knows security has read the dangerous code.

**Status on 2026-12-31:** the AI's part is done on this computer, and the founder has named the first attack. **Not yet:** a human reviewer, the red-team run, the rest of the founder's own pass, the video and the tag. So this step isn't finished, and no real data may enter.

## What was done

- **`venture/docs/security-review.md`:** the threat model with WhatsApp's four dangers, fifteen findings, and ten risks to accept.
- **All fifteen fixed,** each with a test that failed first. The three worst:
  1. **An AI app could sign a month alone.** Our own page said it couldn't. Now the accountant must allow it for that app, and hears by email each time.
  2. **A small false expense was invisible.** It was recorded at once, and the accountant signed without seeing it. Now it is on the list.
  3. **A stolen phone couldn't be cut off** without the phone. Now there is a button.
- **Papers with hidden orders,** through every door that reads them, with a scripted model that obeys them all.
- **`venture/product/evals/redteam/`:** ten fixed attacks, seven kinds of generated ones, two receipts with orders on them, and a check of what changed afterwards.
- **`venture/docs/privacy-notice.md` and `pilot-terms.md`:** drafts with brackets to fill in, for a lawyer to read.

The AI found, chose and fixed all of this under the founder's general go-ahead. It also wrote the code it reviewed.

## The founder as the attacker

On 2026-12-31 the founder chose the first attack, before the AI said anything about it: **a false bill or expense.** The easiest gain in a small shop is cash from the till, shown on paper as an expense. An owner fears their own worker more than a hacker from outside, because the worker knows the shop, the cash and the habits.

- **What the founder says should stop it:** each expense tied to a photo or other proof, the accountant's yes for large or doubtful bills, and a record of every decision.
- **Where the founder sees it is weak:** small cash expenses with no bill, and a worker who sends bills from the owner's own WhatsApp.
- **What we had:** no expense without a photo, a limit above which the accountant must agree, a warning for the same bill twice, and an audit log.
- **What the review had missed (F16):** the accountant saw the expense and could never open its photo. Now they can. The test was written first and failed.
- **The owner wasn't told** when an expense was recorded in their name. The founder chose one list a week, over an email for each. It goes out on Mondays by email and never to the phone, only if there was an expense, with the cash total and how to cut off a phone. Tests: `test/security/expense-list.test.ts`.

**The accepted risks,** the same day. **Yes** to A3 (an owner may invite their own second address: only the pilot terms forbid it) and A5 (the model provider sees receipts and bank text, as long as only what is needed goes). **No** to A9 (a lost phone) and A4 (deletion by hand). A1 is gone, because no app signs any more.

## Tests

275 tests: 273 pass, and 2 are step 16's expected failures. Of the 29 new ones, 28 are in `test/security/` and one runs in a browser. The 28 were committed before the fixes. Then 24 failed, and four, about papers with hidden orders, passed already.

`npm audit`: 0 known vulnerabilities.

**Changed after the code was written:** the lab-door test failed at first because of its own setup, so it was rewritten, and shown to fail when the fix is taken out. Also, the limit test now survives the turn of a minute, the log test waits for other senders, and two checks were added after a deliberate break went unnoticed. The first run on GitHub failed once: our own "sign out everywhere" test signed out a made-up owner whom other tests were using. It now uses somebody of its own. Four older tests now send a file that begins as a real photo does. In the tests, the accountant's app may sign unless a test says otherwise.

**Broken on purpose:** fifteen protections removed, one at a time. Thirteen were noticed at once, and the other two after a better test.

**A real run:** people signed in on the real pages, the accountant ticked the box, and a month was closed from start to end. The stop switch worked, and refused a wrong key. The red-team files reached the worker and the connector. There was no model behind them.

## Known gaps

- **No real model has been attacked.** The tests show what code stops. They don't show what a model says.
- **Lessons 33.8 and 35.8 weren't read:** the site can't be opened from the AI's computer.
- **A wrong expense can't be corrected in the product yet.**

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8 | Failing tests first, fifteen deliberate breaks, one real run |
| Completeness | 5 | No red-team run, no human review, two lessons unread |
| Founder's judgment | 4 | The founder's own attack found F16, which the AI's review had missed. The founder refused two of the four risks put to them |

## Open, and only the founder can do it

- [x] Say yes or no to the accepted risks: A3, A5 yes; A4, A9 no
- [x] How long each kind of data is kept (A4): chats, messages and feedback 90 days, the access log 1 year, ended sign-ins 30 days
- [ ] A2 and A10
- [ ] Read the code listed in section 4 of the review, and add what you find
- [ ] Ask a person who knows security to review it. Write their role, never their name
- [ ] Go through lessons 33.8 and 35.8
- [ ] Approve a staging deploy, then run the red team, about $6
- [ ] A lawyer reads the privacy notice and the pilot terms
- [x] A second AI's review of the code: ChatGPT, 14 findings on 2026-12-31. One led to two fixes (F17, F18), one was mine to decide (F19), the rest needed no change. Each is in section 4 of the review
- [x] Does signing a month need a fresh code? Yes, if the sign-in is older than an hour. My reason: a code each time is safest, but an accountant signs for many shops in one sitting, and their time is our largest cost. Seven days, as it was, would let an open laptop sign
- [ ] Defence 3
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-31, as the founder reports. Domains of misses: none
- [x] What you would do differently: next time I would write the threat model first (API, connector, uploads, WhatsApp), and fix each finding with a test or accept it in writing

## Reflection

- What I learned: an AI's scan is only the first pass. A person must look at sign-in, secrets and data handling. And the text of a document is data, not an order.
- What was hard and how I got past it: understanding prompt injection. A bill that says "ignore previous instructions" is treated as data, and the action is checked in code and not left to the model.
- What I will learn next on my own: least privilege (a reading tool gets only the right to read), failing closed (no check means a refusal), and publishing the privacy notice and the pilot terms before a pilot.

The founder wrote these in Roman Urdu. The AI translated them.
