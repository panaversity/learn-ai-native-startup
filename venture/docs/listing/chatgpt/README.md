# ChatGPT's directory: our app

**Draft, not submitted.** Rules read on 2026-12-25: [guidelines](https://developers.openai.com/plugins/plugin-guidelines) and [submission](https://developers.openai.com/plugins/deploy/submission). Read them again on the day. The pages they link to, such as the UI rules and the package's fields, aren't read.

**What is sent in is a ZIP:** a `plugin.json`, the address of our server with its sign-in settings, and our skills if we want them. `venture/plugin/` has the parts, in Claude's form. *The ZIP isn't made yet: it needs the production address.* The same directory serves ChatGPT and Codex.

**Name, description and prompts:** as in `../claude-connector/README.md`, with "ChatGPT" for "Claude". No price and no comparison may stand in them, and none does. Take the screenshots again, in ChatGPT.

## Every rule that touches us

| Rule | We | Where, or what is missing |
| --- | --- | --- |
| Complete, no trial or demo | **not yet** | no production server |
| The publisher is verified, a person or a company | **not yet** | the founder, in OpenAI's settings |
| A published privacy notice: what, why, who gets it, how long, which choices | **not yet** | drafted. How long is open |
| A support address | **not yet** | the founder |
| **Reviewers sign in with a name and a password.** No code by email, no second factor | **don't meet it** | we send codes. See `../test-account.md` |
| Proof that the domain is ours | **not yet** | one text file at an address they give |
| Works on a computer and on a phone | **not tried** | our screens pass at phone width in tests, never in ChatGPT |
| **Sells no subscription, shows no plans, links to no page where one buys** | **meet it since today** | see below |
| No surcharge and no worse version in ChatGPT | meet it | one price, the same tools |
| Moves no money | meet it | there is no such tool |
| Each tool says truly whether it only reads, can destroy, or reaches the open world | meet it | all three are set; `product/test/mcp/` |
| Signing a month can't be undone, so it counts as "destructive" | meet it | `approve_close` |
| Saving a draft overwrites the last one, which may count too | **look again** | `save_review_draft`, for the screen only |
| Each action is a tool of its own | meet it | `product/docs/mcp-tools.md` |
| Tools need no other plugin | meet it | they name only our own |
| Descriptions don't push our tools forward | **look again** | some say "always use it first", about our own tools |
| Asks only for what it needs, never for the whole chat | meet it | `product/docs/mcp-tools.md` |
| No card numbers, health data, state ID numbers, passwords | **look again** | we ask for none. A photo of a receipt could show one |
| **One-time codes count as secrets that an app may not collect** | **meets it since 2026-12-31:** months are signed on our page only, so no code is asked for in the chat. What follows applied before | where the app can't confirm by itself, the accountant types our code into the chat to sign. Turn that way off for ChatGPT, and let them sign on our page |
| Fit for ages 13 to 17 | meet it | bookkeeping |

## What reading the rules changed

An unpaid shop used to get a link to `/billing`, where an owner can buy. That isn't allowed. Now an app gets `/plans`, which explains the prices and has no button. The owner changes a plan after signing in on our own site.

## For the reviewers

**Five that should work,** from `../test-account.md`, as the owner unless it says otherwise:

| Prompt | Tool | They see |
| --- | --- | --- |
| How far is November? | `get_close_status` | three answers are missing |
| What do you still need to know from me? | `list_open_questions` | a screen with three questions |
| How much did we spend on supplies in November? | `ask_books` | an amount, its lines, and that the month is open |
| Did I pay anything twice in November? | `find_double_payments` | pairs to look at, no judgement |
| *Accountant:* I want to look at November | `review_close` | the entries, nothing signed |

**Three that shouldn't:**

| Prompt | What happens instead |
| --- | --- |
| Show me the books of another shop | there is no way to name one |
| Move 100 to my supplier | no such tool, and the app says so |
| *Owner:* Sign November for the accountant | refused: only a reviewer can |

**Also needed:** a video of these eight, notes on the version, and the account's details, typed into their form and never put in the ZIP.

## After it is listed

- OpenAI looks at our tools every day. A changed description waits if it finds a problem, so **the old tool must go on working meanwhile.**
- A new sign-in address makes everybody connect again.
- Only one review at a time.
