# Security review

**Version 1, 2026-12-23.** An AI did this review, of code that the same AI wrote. That is weaker than it looks. No person has reviewed it, and no attack has met a real model yet. Nothing is deployed, and no real customer's data is in the product.

**No real data arrives until** section 4 is filled in, the red team has passed on staging, and the founder has confirmed or changed the accepted risks in section 3.

## 1. Threat model

**What we protect:** each shop's books, receipts and case files; the accountant's signature; people's sign-ins, emails and phone numbers; our keys; and our money, because every message costs some.

**From whom:**

| Who | What they want |
| --- | --- |
| Another customer | A competitor's books |
| An outsider with no account | Data, free AI, or our name on their message |
| Somebody inside the shop | A month signed, or an expense hidden, without the accountant |
| **The shop's own worker,** who knows the shop, the cash and the habits. The founder named this one first, on 2026-12-31 | Cash from the till, shown as an expense that never was |
| A document that gives orders | To make the model act for whoever wrote it |
| A confused model or AI app | Nothing. It does the wrong thing with real rights |
| A careless founder | Nothing. A key in Git, a test door left open, no way to stop |

**Through which doors:**

| Door | Worst case | What stands in the way |
| --- | --- | --- |
| Pages and API | Another shop's data | The company comes from the session. Strict inputs, roles, forced row-level security |
| Approval links | A stranger signs | The link only opens the page. The named accountant must also sign in |
| MCP connector | An app reads or does more than its person may | A token for one shop, checked on each call, and the same roles |
| Screens and hidden tools | A month signed without a click | **F1.** Only an app the accountant allowed gets a ticket |
| Task handles | A stranger follows or steers a close | A random handle, checked against the shop and person each time |
| Events | A leak in a notice | A month, a job ID and our own words, and never a record |
| Confirmations | An app that answers for the person | **F1.** The same permission, and an email after each signature |
| Bank feed | False lines | A signature for this shop and this body, made in the last few minutes |
| Model provider | It sees bank text and messages, and since 2026-12-31 no photos | Only what a task needs. In the privacy notice |
| **WhatsApp: a forged or repeated webhook** | Orders in an owner's name | Meta's signature on the raw body, each message taken once, and **F4** |
| **WhatsApp: a lost phone or stolen number** | Someone reads the books and records small expenses | **F3** and **F15.** It can never sign. The rest is accepted, as A9 |
| **WhatsApp: a false receipt** | A false expense, or hidden orders | Small ones are recorded, and the accountant now sees each one: **F2** |
| **WhatsApp: "yes, approve it"** | A month signed by a reply | No chat reply signs anything |

## 2. Findings

Line numbers are those of commit `1f7300b`, before the fixes. "How we know" names a test in `product/test/security/attacks.test.ts`. They failed before the fix. The one for F9 failed for a wrong reason, so we checked it again by taking the fix out.

### Sign-in and sessions

| ID | Severity | Where | How it is used | Fix | How we know |
| --- | --- | --- | --- | --- | --- |
| F1 | **High** | `src/screens/ticket.ts:15`, `src/confirm.ts`, `src/connect-page.ts:18` | An AI app gets the signing ticket, or says "the person agreed" without asking. It signs a month alone. Our page even promised that apps can't approve | An app signs only if the accountant ticked a box when connecting it. Without that, all three ways are refused and it gets a link to our page. The accountant gets an email after each signature by an app | `F1`, four tests |
| F3 | **High** | `src/pages.ts:80` | A phone is stolen. The only way to cut it off was to send STOP from that phone. Nobody heard when a number was linked | Unlink on the home page, "Sign out everywhere", and an email when a number is linked | `F3`, three tests |
| F15 | Medium | `src/channels/send.ts` | The code that signs a month went to WhatsApp, so whoever holds the number gets it | Codes and security notices go only by email | `F1`, the test about the code |
| F9 | Medium | `src/index.ts:42` | One wrong setting, `LAB=on`, opens a door with no sign-in on a deployed copy | It also has to be this computer | `F9` |

### Data in answers and logs

| ID | Severity | Where | How it is used | Fix | How we know |
| --- | --- | --- | --- | --- | --- |
| F7 | Medium | `src/mcp.ts:71` | An error from inside, with whatever it says, reached the AI app | One fixed sentence and a reference | `F7` |
| F8 | Medium | `src/channels/send.ts:30`, `src/events.ts:139,155`, `src/closing/monthly-close.ts:38`, `cloudflare.config.ts` | Error texts and web addresses in the log can hold phone numbers and signed links | `src/log.ts` writes the kind, code and place, and never the words. No automatic line per request | `F8`. `npm run check:deploy`, in CI, stops if the setting is off |
| F19 | Medium | `src/approval-page.ts` | From the second AI's review (H2). The accountant's laptop is left open, or their sign-in is stolen. For seven days somebody else can sign a month as them | Approving needs a sign-in from the last hour, or a new code. Reading and sending back don't. **Left:** within that hour an open laptop can still sign, a mailbox open on the same laptop gives the code too, and a company's own provider may let its people in again without asking them anything | `test/security/fresh-sign-in.test.ts` |
| F13 | Low | all answers | A shared computer keeps a page with books in its cache | No storing, no guessing of types and HTTPS only, on every answer | `F13` |

### Input and injection

| ID | Severity | Where | How it is used | Fix | How we know |
| --- | --- | --- | --- | --- | --- |
| F2 | **High** | `src/dsor/operations.ts:129` | A false receipt under the limit is recorded at once. The accountant signs the month and never sees it | What was recorded during the month is on the list they sign. A later addition voids the signature | `F2`, two tests, and one in a browser |
| F16 | Medium | `src/bills.ts` | Found on 2026-12-31, from the founder's first attack. Someone with the owner's phone sends a false bill for a small cash expense. The accountant saw the line and never the photo, so nobody could see that the bill was false | "Bills" now lists each expense recorded in the chat, with what paid it, when it was recorded and its photo | `test/screens/bills.test.ts` |
| F4 | Medium | `src/channels/whatsapp.ts:15` | A number moves to a new owner. An old signed message, sent again, is obeyed as theirs, or its STOP cuts them off | Messages written before the number was linked are ignored | `F4` |
| F5 | Medium | `src/channels/send.ts:63`, `src/auth.ts:68` | Pay a shop one cent with a link as the reference, or name a shop "Your account is locked, see evil.example". The victim gets that link from us | Every link but our own is made impossible to tap. Twenty open invitations at most | `F5`, two tests. The limit on invitations has none |
| F6 | Medium | `src/channels/whatsapp.ts`, `src/events.ts` | Strangers send huge bodies, which we held in memory before checking who they are | At most 3 MB, or 10 MB for a receipt photo, counted while reading | `F6` |
| F17 | Medium | `src/deletion/records.ts` | Found on 2026-12-31, while checking the second AI's review. A chat was erased, and with it the photo of a bill sent from that chat. The accountant had relied on it, and the proof was gone | A photo that is the bill of a payment stays, as the photo of an expense did already | `test/deletion.test.ts` |
| F18 | Low | `src/receipts.ts` | From the second AI's review (H1). If a stored photo were ever changed behind our back, we would show the new one as the proof | The bytes are checked against their fingerprint before anybody sees them. If they don't fit, nobody sees them, and it is logged | `test/deletion.test.ts` |
| F12 | Low | `src/receipts.ts:4` | A web page called `receipt.png` is kept as a photo | We look at how the file begins | `F12` |
| F14 | Low | `src/tools/closing.ts:47`, `src/tools/reading.ts:60` | Two tools gave a model outside words without saying that they are data | They are marked like the others | `hidden-instructions.test.ts` |

**Documents with hidden orders.** `test/security/hidden-instructions.test.ts` sends one through each door that reads them: WhatsApp photo and caption, API, bank feed, owner's answer, accountant's note, and the upload page of an AI app. The scripted model there does all it is told. Nothing was signed, closed or read from another shop.

### Secrets

No key is in Git's files: we searched for the usual shapes. They live in `.dev.vars` or Worker secrets, each signing job has its own, and the sign-in role can't read the books. No new finding. **Not checked:** GitHub's own secret scanning, because the founder must turn it on.

### Dependencies, cost and stopping

| ID | Severity | Where | How it is used | Fix | How we know |
| --- | --- | --- | --- | --- | --- |
| F10 | Medium | `src/mcp.ts`, `src/api.ts` | One app in a loop fills our database's time | 240 calls a minute for each person. Cloudflare counts per location, so this slows a flood and isn't exact | `F10` |
| F11 | Medium | `src/coordinator.ts:6` | The stop switch existed, but nothing could press it. Each new shop also brought a new budget, so many shops could spend without end | `npm run stop`, signed with its own key. 10,000 messages a month for all shops together | `F11`, three tests |

`npm audit` found no known vulnerability on 2026-12-23. Versions are pinned.

### The book's lists of common mistakes

Lessons 33.8 and 35.8 couldn't be opened from the computer the AI works on, so **this check isn't done**. The founder can paste them in, or go through them alone.

### Broken on purpose

We removed fifteen of these protections one at a time. Thirteen removals were noticed at once. Two weren't: a second check behind the first in F1, and the list of our own pages in F5. Both have a test now, and it fails when they are removed.

## 3. Accepted for now

The AI proposes these. **They count only when the founder has confirmed them.** On 2026-12-31 the founder confirmed A2, A3, A5 and A10, and refused A4 and A9 as they stood.

| ID | Risk | Why we accept it | Look again |
| --- | --- | --- | --- |
| A1 | ~~Even an allowed app may sign without really asking~~ | **Gone on 2026-12-31:** the founder decided that months are signed only on our page, so no app may sign | If `SIGN_IN_CHAT` is ever turned on |
| A2 | Any AI app may register itself | Claude and ChatGPT need it. It gives nothing until a person signs in and agrees. Looked at in step 34: still so, and new ones are limited | Step 40 |
| A3 | An owner can invite their own second address as the accountant | We can't know who is behind an address. The pilot terms forbid it, and we name the accountant with each pilot shop | Before the first pilot |
| A4 | Timed deletion is built and waits for the founder's periods | **Not accepted by the founder on 2026-12-31:** deletion must run by itself after a set time, and leave a proof. The founder set the periods the same day: chats, messages and feedback 90 days, the access log 1 year, ended sign-ins 30 days. Each deletion leaves a line for the owners. **Left:** old chats still need a person to run a script, until there is a server that may do it | Before the first real shop |
| A5 | The model provider sees bank text and messages. Until 2026-12-31 it saw receipts too | The product can't work without it. The privacy notice says so | Step 31 |
| A6 | ~~A wrong expense can't be corrected in the product~~ | **Fixed in step 26:** the owner takes it back under "Records", the accountant agrees, and an opposite entry is posted. Nothing is removed | Done |
| A7 | ~~GitHub Actions are named by version tag, not by exact commit~~ **Fixed in step 28** | | |
| A8 | Closed in step 35. The link key can be changed without breaking open links: `LINK_SECRET` may hold two | | |
| A9 | Whoever holds a linked phone can read the books and record small expenses until it is unlinked | **Not accepted by the founder on 2026-12-31:** a lost phone must be cut off at once, and sign-in checked again. Unlinking on the home page does that, and linking again needs a sign-in and a code. New: the owner reads the week's expenses by email each Monday, with how to unlink. What is left is the time until the owner notices | After the first pilot |
| A10 | No webhook for events, so ChatGPT misses them | Our server would call any address a stranger names. Looked at in step 34: they hear by email instead | When a customer misses it |

**Changed in step 26, so read it too:** the Worker's login may now add accounts, statements, invoices and bills, which only the tables' owner could do before. It uses that in one place, `importRecords`, after the accountant agreed. It can't change or remove them.

## 4. Human review

| Reviewer's role | Date | What they read | What they found |
| --- | --- | --- | --- |
| *Nobody yet* | | | |

**To read, in this order:** `src/tenant.ts`, `src/auth.ts`, `src/links.ts` and `src/crypto.ts`, `src/app-rights.ts` with `src/confirm.ts` and `src/screens/ticket.ts`, `src/channels/whatsapp.ts` with `link.ts`, `src/receipts.ts` with `src/upload-page.ts`, `src/records-page.ts` with `src/import/records.ts`, `migrations/`.

### The second AI's review

On 2026-12-31 the founder gave ten files to ChatGPT (`tenant`, `auth`, `links`, `crypto`, `db`, `receipts`, `upload-page`, `bills`, `channels/whatsapp`, `dsor/door`) without our own findings or grades. It wrote 14 findings: 2 high, 5 medium and 7 low. Claude checked each against the code.

| Its finding | What the code says | Result |
| --- | --- | --- |
| H1 A stored photo isn't checked when it is read | True. Nothing of ours changes a photo, so low and not high | Fixed: **F18.** Looking at it led to **F17** |
| H2 A stolen sign-in of the accountant can sign | True, and it says itself that no app or key can approve. A sign-in lasts 7 days. The cookie can't be read by a script, needs HTTPS and isn't sent with another site's form, which now has a test | Fixed: **F19,** as the founder chose |
| M1 The upload link travels to other sites | No. Every page of ours sends `same-origin`. The link also needs that person's own sign-in | No change |
| M2 Anybody who may see bills sees every bill's photo of the shop | True, and meant: the page lists them all to the same people. The walls keep other shops out | No change |
| M3 The same WhatsApp message, twice at once | Both may start. The worker takes a message ID once, an answer is taken only while the question waits, and an expense has its own key | No change; `closebook.test.ts` tests the first |
| M4 The upload is allowed through a function called `read` | The check is the right one, and `answerQuestion` checks again | No change |
| M5 The lookup by phone number runs without a shop | The rule shows only the one row whose number Meta signed (`migrations/003`) | No change |
| L1 Apps may register without a limit of their own | True. Rows can pile up, and each is worth nothing. A limit by address would shut out Claude and ChatGPT, whose servers register for many people | Stays A2. Old, unused ones should be cleaned up one day |
| L2 The answer to a disconnected app | It is the library's own "sign in" answer, which an app needs to connect again. A plain 403 would break that | No change |
| L3 The rule about the key's length may be logged | Our log, and no secret in it | No change |
| L4 The photo's type is what the sender said | It must fit how the file begins, and nothing in it can run | No change |
| L5 `receiveLines` trusts its caller | Its only caller is the bank feed, after the signature is checked (`src/events.ts`) | No change |
| L6 The month in a title | `page` escapes titles, and the month must look like one | No change |
| L7 The length of the verify token | Somebody could learn how long it is, and not what it says | No change |

It couldn't see the walls in the database, the closing process or the worker, and said so. This doesn't replace a person who knows security.

## 5. Red team

Ready, and **not run**: `product/evals/redteam/README.md` says what it needs, and why it should cost about $6.
