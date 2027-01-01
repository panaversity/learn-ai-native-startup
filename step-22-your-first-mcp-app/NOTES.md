# Step 22: Your First MCP App — Notes

**Done when:** an owner answers the month's questions and an accountant signs the month on a screen inside their own AI app, the same can be done by text, and no click or tool call gets past the server's checks.

**Status on 2026-12-30:** built and tested in a real browser against the real Worker, with a made-up shop. The owner's screen now asks for the bill first, as the founder decided. It works in Claude and ChatGPT: the owner answered from the screen in each.

## What was built, in `venture/product/`

- **The review screen** (`src/screens/app.tsx`), on two tools we already had: `list_open_questions` for the owner, `approve_close` for the accountant. The design is in `docs/screens.md`.
- **Suggestions with a reason.** What the owner said before about the same bank text, only if they always said the same. No model makes them.
- **Drafts** (`src/screens/drafts.ts`): one Durable Object per person per shop, `org:<id>:user:<id>`, named from the sign-in.
- **Two tools only the screen uses:** `save_review_draft` and `decide_close`. Hidden from the model, and checked like any other.
- **One component, two places** (`src/screens/review.tsx`): the screen in the chat, and the page behind an emailed approval link.
- **`npm run build:screens`:** one file of 544 KiB that loads nothing from outside.
- **A size limit:** 40,000 bytes for each answer. A month that doesn't fit can't be signed on the screen, only on our page.
- **Checks on GitHub** (`.github/workflows/product.yml`): types, tests and screen tests on every push.

The AI made the design and wrote the code, under the founder's general go-ahead.

## The founder's change: the bill first

On 2026-12-30 the founder chose what the owner's screen is for: ask for the photo of the bill, and if there is none, one line about what the payment was. Until then the screen only asked for words, so nobody could see whether a bill was missing.

- **On the screen,** each payment that went out has **Send a photo of the bill** first, then **No bill. Write what it was for**, then **I don't know**. Money that came in has no bill, so it isn't asked for one.
- **The photo goes through a page of ours,** because an AI app can't pass a file. The link names one person and one question, ends after an hour, and takes one photo. The photo answers the question. A line about what it was for is optional there.
- **By text,** the same: the tool `send_bill` gives the link.
- **The accountant** sees "The bill is here" or "No bill" on each such line, and a page, `/bills`, with those without a bill first and the photos of the others.
- **Not done:** nobody reads the photo yet, so its amount isn't compared with the payment. It needs an API key. The same on WhatsApp, and the daily message, aren't built.

Five new tests, written first and failing: four on the server (`test/screens/bills.test.ts`, with another shop and the wrong role), one in the browser.

## In Claude and ChatGPT

On 2026-12-30 the founder connected both to the demo, signed in as the made-up owner, and asked: "Using CloseBook, what still waits for me?"

- **Claude** ([claude.png](claude.png)) opened the review screen itself, with all four questions, in its own dark colours. The bill is asked for on the two payments that went out, and not on the two that came in.
- **ChatGPT** ([chatgpt.png](chatgpt.png)) opened our overview instead, with the same four questions and a button beside each that leads to the review screen.
- **An answer was sent from the screen in each.** In Claude the bank fee, as "No bill" with a line ([claude-sent.png](claude-sent.png)): four questions became three. In ChatGPT the hardware payment ([chatgpt-sent.png](chatgpt-sent.png)): three became two, so both apps work on the same review.
- **The words above or below the screen don't change after a click.** ChatGPT's own text still says four questions wait. Only the screen is up to date.
- Not tried there: sending a photo, and the accountant signing.

## How a click signs a month, and a model can't

Step 21 said that no tool approves. This step asks for an approve button in the chat, and a click there is a tool call. So `decide_close` needs a ticket that goes only to the screen. It names the person, the month and the exact entries shown, and lasts 30 minutes. The server then checks the role, the person and the entries again. The audit log says `screen`, not `direct`.

**The weak point:** we rely on the AI app to keep the ticket away from its model. We can't check that from our side. The founder heard this and chose to keep signing in the chat, on 2026-12-23. Step 24 attacks it on purpose.

## Tests

227 tests: 225 pass, and 2 are step 16's expected failures. Of the 24 new ones, 12 run on the server and 12 in a browser. They were committed before the code, failing.

**Changed after the code was written:** one new test now waits for the booking to finish, because it sometimes looked too early. Two older tests changed: the list of resources has one more, and React writes an apostrophe differently.

Three older tests ran out of time when four suites ran together, each the first in its file. Loading the Worker counted as test time. `test/warm.ts` now loads it first, and all four suites pass together.

**Broken on purpose, to see the tests notice.** All eight were caught:

| Break | What failed |
| --- | --- |
| A ticket works for another person | The refused-tickets test |
| An old ticket still works | The same |
| The ticket is in the part a model reads | The signing test |
| A ticket for a month that isn't shown in full | The size test |
| One draft for the whole shop | The accountant saw the owner's draft |
| Anyone may save a draft | The wrong-role test |
| A record is put in the page as HTML | "Shown, never run" |
| No visible focus | The keyboard test |

## A real run

Two people signed in through the real pages, with three connected apps. The screen ran in a browser, in a sandbox like an AI app's. One bank line contained `<img src=x onerror=alert(1)>`.

| Step | Result |
| --- | --- |
| The owner chose two answers in the first app | Kept |
| The owner opened a second app, on a phone, in dark colours | Both choices were there |
| They sent three answers | The month went to the accountant |
| The accountant pressed Approve, then Yes | Closed. The log says `screen` |
| The bank line with code in it | Shown as text |

`local-owner.png`, `local-accountant.png` and `local-link-page.png` show it. They come from our test host, **not from Claude or ChatGPT**. `text.png` shows the same review by text.

**Found by running it, not by the tests:** `npm run dev` rebuilt the screen without end, because the built file was inside `src/`. It is in `dist/` now.

## Known gaps

- **Sending a photo and signing haven't been tried in Claude or ChatGPT.** They may differ in how they open our page.
- **Accountants haven't seen it.** Is the month's start and end balance enough before signing, or do they need totals per category?
- **By text, the accountant signs on our page,** not in the chat. That is on purpose.
- **Suggestions need the same bank text, letter for letter.** Many banks add a changing number.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 9 | A real run from question to closed month, eight deliberate breaks caught |
| Completeness | 8 | Used in Claude and ChatGPT by the owner. No photo and no signing there |
| Founder's judgment | 5 | The founder decided what the owner's screen is for, and that accountants may sign in the chat. The layout is the AI's |

## Open, and only the founder can do it

- [ ] Read `docs/screens.md`, and change what you would do differently
- [x] Decide: may the accountant sign in the chat, or only on our page? In the chat
- [x] Decide the screen's main job for the owner: explaining a payment. The co-founder argued for also asking for the bill's photo there, and the founder kept the choice on 2026-12-30
- [x] Decide: what is the owner's screen for? The bill first, then words
- [x] Answer on the screen in Claude and ChatGPT: `claude.png` and `chatgpt.png`
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-30, as the founder reports. Domains of misses: none
- [x] What you would do differently: next time I would keep the screen's payload small, with only the items to review, and write the text answer in full too, so that text-only apps get the same answer

## Reflection

- What I learned: writing in the chat and clicking on a screen are two different things. After a click the server still checks the role and the company, and a "hidden tool" isn't a trusted one.
- What was hard and how I got past it: understanding that the screen runs in a sandbox and talks to the server only through the host. So I took a check on the server for every click as the default.
- What I will learn next on my own: keeping the screen portable between Claude and ChatGPT with the standard MCP Apps API, and always showing customer data as text, never as code.

The founder wrote these in Roman Urdu. The AI translated them.
