# Step 23: Long Work in the Chat — Notes

**Done when:** a person starts a close from their AI app and gets a handle at once, hears when they must do something, and a month is signed only after they confirm it, while nobody outside the shop can see or steer any of it.

**Status on 2026-12-31:** built and tested on this computer, with a made-up shop and test clients. The founder decided that months are signed only on our page. The founder ran it in Claude and ChatGPT the same day. The step's list is done.

## What was built, in `venture/product/`

- **The lists the step asks for:** `docs/long-work.md` has the long work, the moments and the actions that can't be undone. The AI drafted it. The step wants the founder's own.
- **A task** (`src/app-tasks.ts`): `start_close` gives a handle to an app that knows MCP Tasks. The Workflow does the work, and the handle is its ID, with 128 random bits.
- **A fallback for every other app:** `get_job_status`. It reads the same record, so both tell one story.
- **Three events** (`src/app-events.ts`): questions wait, a month waits to be signed, a close ended. They go through our Queue. They hold a month, a job ID and one sentence of ours.
- **A question before signing** (`src/confirm.ts`): `approve_close` names the shop, the entries and the effect, and waits for the person. The seal on it names the company, person, arguments, exact entries and time.
- **A fallback for an app that can't ask:** we send the person a code by email or WhatsApp. The app never sees it, so a model can't confirm alone.
- **People who leave:** the close looks again at the owner and the accountant before each step with an effect. Removing somebody wakes it at once.

`approve_close` used to show the month. That is now `review_close`, which changes nothing.

The AI made the design and wrote the code, under the founder's general go-ahead.

## The founder's decision: sign only on our page

On 2026-12-31 the founder chose our page over a code by email. So signing in the chat is off (`SIGN_IN_CHAT` in `cloudflare.config.ts`), also for an app that was allowed before. The question, the seal and the code stay built and tested, because the step asks for them, and `npm run demo -- --fresh --ready --try-signing` shows them. The test for "no app may sign" was written first and failed.

## Tests

246 tests: 244 pass, and 2 are step 16's expected failures. Of the 19 new ones, 18 are in `test/long-work/` and one is in `test/tenant/sign-in.test.ts`. All but one were committed before the code, failing.

**Changed after the code was written:**

- One test is new: a wake that changes nothing. While building, we saw that it would have used up a reminder, or ended a review as expired.
- One test expected the Workflow to say "waiting". The local runtime says "running", so both are accepted.
- Three tests got one more check each: the same answer sent twice, a wrong header, and two handles that must differ.
- Older tests: the job ID now ends in a random part, there are more events, and `review_close` replaced `approve_close`.
- The tool-selection file keeps its twenty requests. Two were replaced, so that the new tools are covered. It hasn't been run with a model.

**Broken on purpose, to see the tests notice.** Ten of eleven were caught at once:

| Break | What failed |
| --- | --- |
| A seal works for another person | The refused-seals test |
| An old seal still works | The same |
| A seal works for other arguments | The same |
| A seal works for other entries | The same |
| Any code is accepted | The code test |
| `approve_close` signs before the answer | The confirmation test |
| Every accountant gets the event | The events test |
| An owner who left isn't noticed | Both tests about owners |
| An accountant who left isn't noticed | The demotion test |
| A wake ends the wait | The test about wakes |
| The handle isn't random | **Nothing, at first.** The test now compares two handles |

## A real run

People signed in through the real pages and connected their apps. `local-long-work.png` shows the first run. The clients are ours, **not Claude or ChatGPT**.

| Step | Result |
| --- | --- |
| An app that knows Tasks started November | A handle at once, status `working` |
| Both apps asked for events | The owner's and the accountant's own, and nothing else |
| The accountant chose "Not now" | Nothing was signed |
| An older app sent a wrong code | Refused |
| The accountant chose "Approve" | Closed. The log says `confirmed` |
| In a second run, the older app sent the code from the email | Signed and closed. The log says `code` |
| A second owner started December, and was removed on our page | It stopped in under a second, and said why |

## In Claude and ChatGPT

On 2026-12-31 the founder connected both to the demo, as the made-up owner.

- **Claude started the close** ([claude.png](claude.png)). It had an answer at once, "starting", and told the owner that it runs for days and that an accountant must sign.
- **ChatGPT told where it stands** ([chatgpt.png](chatgpt.png)): `waiting_owner`, four questions for the owner, seven lines not booked. It said that the month isn't closed.
- So work started in one app can be followed in the other.
- **Claude asked before signing** ([claude-confirm.png](claude-confirm.png)), with the made-up accountant connected and `--try-signing` on. After "Approve November 2026" it showed our question in a box of its own, with the shop, 3 entries, 4 lines left open and "nobody can change it afterwards". So it needs no code by email.
- It also warned her, before that, that two card sales weren't among the entries.
- **The owner can't sign, seen by accident** ([chatgpt-owner-refused.png](chatgpt-owner-refused.png)). ChatGPT was still connected as the owner when it was told to approve. It was refused, and said that only the accountant can.
- **ChatGPT needed the code** ([chatgpt-code.png](chatgpt-code.png)), as the table below expected. We sent it by email, and nothing was signed until then.
- **With the code, ChatGPT still didn't sign** ([chatgpt-not-signed.png](chatgpt-not-signed.png), the code blacked out). It said that "a security check" blocked the request. **The block was on ChatGPT's side:** our log shows one `approve_close` call from ChatGPT, the one that asked for the code, and no second one with it. Claude's two calls, the question and the answer, are both there. ChatGPT doesn't say why. A likely reason is its rule against apps that collect one-time codes. It told the accountant truthfully that the month isn't signed.
- **The accountant then signed on our page** ([our-page-signed.png](our-page-signed.png)), which is the only way in the product.

## Which fallback each app needs

From the protocol's [client matrix](https://modelcontextprotocol.io/extensions/client-matrix), **not from trying them**:

| App | Long work | Events | Confirmation |
| --- | --- | --- | --- |
| Claude on the web | Task | Email, WhatsApp or the screen | Asked on each call; the code if it can't |
| Claude Desktop | `get_job_status` | The same | The same |
| ChatGPT | `get_job_status` | The same: it needs a webhook, which we don't offer | The same |

## Known gaps

- **We can't check that an AI app really asked the person.** A code is stronger, unless the model can read their email.
- **Cancelling a task doesn't stop the close.** It is the shop's work. An owner has no button to stop one month.
- **An event without the `Mcp-Name` header is accepted.** The spec wants it refused, but the official client doesn't send it. A wrong one is refused.
- **No limit on wrong codes.** There are about a million million codes, and each lasts at most 20 minutes. Step 24 looks at limits.
- **A small expense can be recorded without a second question,** and there is no tool to correct it yet.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 9 | Two real runs, eleven deliberate breaks, one of which led to a better test |
| Completeness | 8 | Run by the founder in Claude and ChatGPT. No webhook, and ChatGPT doesn't pass a code on |
| Founder's judgment | 5 | The founder decided where a month is signed, and it changed the product. The AI drafted the lists, and the founder kept the moments |

## Open, and only the founder can do it

- [x] Which moments a person hears about: the founder kept the three, on 2026-12-31. A message goes out only when somebody has to do something
- [x] Decide: is a code by email good enough for signing, or only our page? **Only our page**, on 2026-12-31. The chat only starts the process
- [x] `claude.png` and `chatgpt.png`, with the free demo: a close started in one, and followed in the other
- [x] A confirmation asked before signing: a question in Claude, a code by email in ChatGPT
- [x] Sign the month on our page
- [x] Find out who refused the code in ChatGPT: the call never reached us
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-31, as the founder reports. Domains of misses: none
- [x] What you would do differently: next time I would start long work, such as a close of 20 minutes, as a task and return the handle at once, instead of keeping a tool call open. Signing would be on our page and not in the chat

## Reflection

- What I learned: the task's handle is the workflow's run ID. The stateless connector only starts the work and tells its status, and the workflow does it. The role is checked again at the moment of approval: a reviewer removed on Wednesday can't approve on Thursday.
- What was hard and how I got past it: elicitation and sealed state. A confirmation is tied to the person, the arguments and an expiry, and text-only apps need a fallback of two calls.
- What I will learn next on my own: testing both events and the polling fallback, and telling a customer clearly, while a month waits for review, what we now need from them.

The founder wrote these in Roman Urdu. The AI translated them.
