# Growth loops, and losing a platform

**The step asks for the founder's guess first:** the loop you believe in, and the platform you would least like to lose. It belongs in step 45's `NOTES.md`, before you read on.

## 1. Growth loops

**None turns today: there is no customer.** What could turn, and the number that would show it:

| Loop | Its steps | The measure | Today | What speaks against it |
| --- | --- | --- | --- | --- |
| The accountant brings clients | signs one shop's month → saves time → proposes us to the next | share of new shops an accountant sent | none | they may lose paid hours, and carry the risk |
| Corrections make the next close better | a correction → a lesson → a release | corrected months out of closed ones, by the shop's age | none | it helps that shop only. It brings nobody |
| Use lifts a listing | people use it in an AI app → it ranks higher | shops that came through a directory | not listed | we don't know how they rank |

**Network effects: none.** One shop gains nothing when another joins. What we learn from one shop's records never goes to another. What would create one: accountants who have many shops here, so that a shop picks an accountant and gets us. That is a hope.

## 2. If a platform shut us out tomorrow

We are on no platform yet, so this is about the plan.

| Platform | Still runs? | Reach customers? | Revenue after 30 and 90 days | The first week |
| --- | --- | --- | --- | --- |
| Claude's or ChatGPT's directory | Yes: WhatsApp, our pages, signed links, the worker | Yes, we have their addresses and the contract | *open: no revenue* | tell shops to use WhatsApp or the page |
| WhatsApp | Yes: pages, links, AI apps | Yes, by email | *open* | send reminders by email alone |
| QuickBooks' API | For shops with native books, yes. For the others the close stops | Yes | *open* | hand the month over as a file, and offer native books |
| Our model's provider | Closes, yes: no model is in them. The chat falls back to a second model of the same provider, so **no chat** | Yes | *open* | run the founder's trial of another model (`model-trial.md`) |
| Cloudflare or Neon | **No** | Yes, if we keep the list elsewhere | *open* | `product/docs/runbook.md`. Neither has a stand-in |

**The real single point isn't a directory.** It is the host, and one provider for the chat.

## The rehearsal

- **Done here, with a made-up shop:** a month from bank lines to a signed close, with no AI app and no model at all. `product/test/closing.test.ts` runs it on every push, and counts the model calls: none. The same for books in QuickBooks, against a stand-in.
- **Not done:** on staging, with the connector switched off. There is no staging yet.
