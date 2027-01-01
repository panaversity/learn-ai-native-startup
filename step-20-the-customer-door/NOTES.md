# Step 20: The Customer Door — Notes

**Done when:** people sign in to their own shop with one role each, nobody and nothing can reach another shop, and an owner can record an expense from a WhatsApp photo.

**Status on 2026-12-30:** built and tested on 2026-12-22 with made-up shops. The founder tried to break in three ways, and couldn't. Not deployed. No real email or WhatsApp message has been sent yet: that needs the founder's accounts.

## What was built, in `venture/product/`

- **Sign-in** (`src/auth.ts`): Better Auth with the organization plugin. A code by email, and no passwords. Roles: owner, reviewer and viewer.
- **The tenant module** (`src/tenant.ts`): the one place that works out the person, the company and the role. It reads membership from the database on every request.
- **The role table** (`src/roles.ts`): one table, checked before every tool, route and process start.
- **Pages** (`src/pages.ts`): sign in, create and switch shops, invite, remove, answer questions, link a phone.
- **The API** (`src/api.ts`): `/api/v1`, for the monthly close and for talking to the worker.
- **Approval links** now need the named reviewer, signed in to the right shop.
- **WhatsApp** (`src/channels/`): the signed webhook, number linking, photos, answers to questions, and sending.
- **`migrations/003_customer_door.sql`**.

The AI made the design choices and wrote the code, under the founder's general go-ahead.

### The tables Better Auth uses

| Table, in the `auth` schema | What it holds |
| --- | --- |
| `user` | A person: name and email |
| `session` | A sign-in, and which shop is open in it |
| `account` | A link to another sign-in service. Not used yet |
| `verification` | Email codes, stored as hashes |
| `organization` | A shop |
| `member` | Who belongs to which shop, in which role |
| `invitation` | Invitations and their state |
| `rateLimit` | Counts tries, to stop guessing |

These tables span shops, so they have their own database role. It can't read the books, and the app's role can't read them. A database trigger copies each change of membership to our `members` table in the same transaction.

## Which code makes each wall hold

| Attempt | Stopped by |
| --- | --- |
| Another shop's list or ID | The company set on the transaction, and row-level security |
| A company named in the body or the address | Strict inputs in `src/api.ts` |
| A company named in a header | Nothing reads it |
| A message or document that names another shop | Strict tool inputs in `src/closebook-worker.ts` |
| A session pointed at a shop the person isn't in | The membership check in `src/tenant.ts` |
| A removed member | The same check, on their next request |
| A viewer who approves or starts a close | `src/roles.ts` |
| A borrowed approval link | `src/approval-page.ts` compares the link with the sign-in |
| Another website posting our form | `fromElsewhere` in `src/html.ts` |
| An approval by chat | A chat has no way to approve |

## Tests

174 tests: 172 pass, and 2 are step 16's expected failures. The 43 new ones, in `test/tenant/`, were committed before the code, failing.

**Changed after the code was written:** each made-up browser got a real-looking IP address, because the sign-in library counts tries by address, and one wait was made shorter. Older tests now sign in before they approve.

**Broken on purpose, to see the tests notice.** All four were caught:

| Break | Failed test |
| --- | --- |
| Not checking that a member is still active | A removed member is refused |
| Accepting forms from other sites | Two tests |
| Accepting WhatsApp calls without a signature | The webhook test |
| No limit on guesses of a linking code | Stops after five guesses |

**Bugs the tests found:**

- Fetching a WhatsApp photo would have failed every time: I used a setting that Workers doesn't support.
- One waiting question held up every other chat reply for ten seconds.

## The AI's own three attempts, on a running copy

Two made-up shops, signed in through the real pages. Ann tried to reach Bob's shop:

| Attempt | Result |
| --- | --- |
| Bob's company ID added to the address | Refused, 400 |
| Bob's company ID in the request, then in a header | Refused, 400. The header changed nothing |
| Bob's company ID sent to the page that switches shops | Refused, 400 |

## The founder's three attempts

On 2026-12-30, in the demo on the founder's own computer, with made-up shops. The AI suggested the attempts, and the founder did them.

| # | Attempt | Result | Screenshot |
| --- | --- | --- | --- |
| 1 | Bilal, of another shop, adds `companyId=ali` to the address | Refused: there is no such field. The shop comes from the sign-in | [1](attempt-1-company-in-address.png) |
| 2 | Bilal opens an invitation to Ali's shop that was sent to Rae, and accepts it | Refused: it isn't for his email address | [2](attempt-2-borrowed-invitation.png) |
| 3 | Rae joins Ali's shop as a viewer, Ali removes her, and she opens it again while still signed in | She sees no shop | [before](attempt-3a-member.png), [after](attempt-3b-removed.png) |

The step also names a document that says "this is for company B". That wasn't tried by hand: it needs a model key. A test covers it.

## A test conversation

From the test, with a scripted model and Meta's side made up:

> **Owner:** *(photo)* paid Metro Flour 42.50
> **CloseBook:** Recorded: 42.50 USD, Metro Flour.

One entry, with the photo kept as its receipt, through the governed door.

## Known gaps

- **Voice notes and PDFs** get a polite answer that asks for text or a photo. The step asks for them too.
- **To answer a question in WhatsApp, the owner must reply to that message.** A plain message is treated as something new.
- **A crash at the wrong moment can send a message twice.** It never loses one.
- **The owner could invite their own second email as the reviewer.** Code can't tell. The accountant must be known to us.
- **Anyone who can get an email code can create a shop,** up to five. Decide before launch if that should be by invitation.
- **A new shop has only the five accounts the code needs.** There is no page to add the accountant's list yet.
- **Meta's rules on templates and the 24-hour window** are built from general knowledge and not yet checked against a real account.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 9 | Real Postgres, the real sign-in library, a running copy, four deliberate breaks caught |
| Completeness | 7 | No real email or WhatsApp message, no voice or PDF |
| Founder's judgment | 6 | The founder added a role, and tested the walls by hand. The other choices are the AI's |

## Open, and only the founder can do it

- [x] Sign in as a member of one shop and try three ways to reach another
- [x] Defend the role table with the AI, and change it where you disagree: the shop's own accountant gets a role of their own, which sees the list and approves nothing. Not built yet
- [ ] Meta for Developers: an app with a free test number, and business verification started early
- [ ] A domain for sending email, and the Neon `dev` branch
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-30, as the founder reports. Domains of misses: none
- [x] What you would do differently

## What I would do differently

I would always take the company's ID from the signed-in session, never from the request body, and check the role in the database again on every action.

## Reflection

- What I learned: the tenant module belongs in one place, where the first check happens. Cross-tenant tests aren't made of "show me my data", but of asking for somebody else's and being refused.
- What was hard and how I got past it: understanding that an approval link doesn't work on an old role. So I kept the rule that authority is checked again at the moment of the action.
- What I will learn next on my own: on a messaging channel too, to take the company from the linked number, and to allow approvals only by signed link, never by a chat reply.
