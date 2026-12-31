# Every place a shop's data is

`test/cross-tenant/` tries to cross between two shops in each of these, on every push. A new store gets a line here and a test there: a test fails if a table, object, bucket, queue or process isn't on this page.

"Goes with" says which deletion takes it: `chat` = `npm run delete:conversation`, `shop` = `npm run delete:company`. What neither can reach: `deletion.md`.

## Postgres

One wall for all: each row has `company_id`, forced row-level security, and the company set for each transaction from the sign-in. The Worker's login can't delete records.

| Tables | What they hold | Goes with |
| --- | --- | --- |
| `companies`, `members`, `accounts`, `close_schedule` | The shop, who is in it (with their email), its accounts, its closing day | shop |
| `company_ids` | IDs only. Every shop's code may read it: the schedule must know which shops exist. So does `close_schedule`: a shop's ID, a member's ID and a day | shop |
| `bank_lines`, `statements`, `open_documents` | The bank's lines, and what is owed | shop |
| `postings`, `entries`, `receipts` | The books: entries, and for each expense its supplier, amount and photo's fingerprint | shop |
| `proposals`, `audit` | **The door's records (DSoR):** what was proposed, decided, intended and done, refusals too | chat: the content of what never reached the books, and all notes. shop: all |
| `matters`, `case_records`, `jobs` | **The case file (SSoR):** one for each month. The people's words are in `case_records.body`, apart from its shape | chat, for a close: people's words. shop: all |
| `assignments`, `steps` | A message to the worker, its answer, and what each tool said | chat |
| `questions`, `outbox` | What we asked and were told, and messages to people | chat: the words. shop: all |
| `whatsapp_links` | A phone number and the member it belongs to. A number belongs to one member of one shop | shop, or when they write STOP or leave |
| `whatsapp_codes` | **No shop yet:** a number that asks to be linked, and the hash of its code. The row can be read only by naming the number | when the code is used, or is asked for again |
| `events_in`, `events_out`, `member_events` | Which events were taken, and which months moved. No record | shop |
| `app_rights`, `api_keys`, `webhooks`, `webhook_messages`, `connections` | What an app, a key or an address may do. Keys as hashes, a connection's secret encrypted | shop |
| `workers`, `usage`, `feedback` | Which workers a shop has, what they cost, and what people told us about the product | shop |
| `subscriptions`, `charges` | Whether a shop may start new work, its customer ID at Stripe, and one line for each month it owes, with a dispute in its own words. No card and no invoice | shop |
| `company_skills`, `connect_rules` | What the shop's own AI apps are told about its books, in every version the owner made, with the owner's own rules. Who may connect an app: roles and member IDs | shop |
| `files` | Which conversation each file came from: the lineage that a deletion follows | chat |
| `experience` | What happened in each finished job, with names masked | chat. shop: all |
| `dreams`, `candidates`, `memory` | What a dream proposed, and the lessons a person approved, for this shop alone. The Worker can't write `memory` | shop |
| `outside_claims` | For books kept in another system: which bank lines, documents and entries were used once | shop |
| `releases` | Which lessons this shop's worker reads, word for word, in numbered sets that never change | shop |
| `tickets` | What waits for a person of our own company: IDs, how urgent, and since when. Never a customer's words | our own company, treated as a shop |
| `documents`, `passages` | A shop's own papers, whole, and the same cut into passages with their numbers | the shop, or one paper on `/documents` |
| `knowledge_passages` | The rules our expert approved, the same for every shop. No shop's key, and no shop's data | not at all: written only by the tables' owner |
| `shared_skills` | Our method, as the expert approved it, the same for every shop. No shop's key, and no shop's data | not at all: written only by the tables' owner |
| `founder_briefs` | The founders' weekly numbers over all shops that count. Sums, and no shop's ID, name or words. With very few shops a sum can be one shop's | not at all |
| `known_names` | The names an owner told us to hide from the model | shop, or one name on `/names` |
| `placeholders` | What stands behind `[PERSON_1]` in a conversation: names and numbers we kept from the model | chat, or 30 days after it was last used |
| `access_log` | Who got in, who changed what somebody may do, and what we did: IDs, times, and no name. The rows of `all` are ours, for every shop | shop, or when the period the founder set is over |
| `access_reviews` | Which list of people and roles an owner confirmed, for which month | shop |
| `retention` | How long each kind of data is kept. The same for every shop, and no shop's data | not at all: written only by the tables' owner |
| `left_shops` | That a shop left, when, and until when its books are kept | with the books |
| `erasures` | What was deleted, where, when and at whose request. No words | stays |
| schema `auth`: users, sessions, shops, invitations, apps and their tokens, a company's own identity provider | Sign-in. Another login than the Worker's own, and neither can read the other's | shop. A person who is in another shop too stays |

## Everything else

| Store | What it holds | Its key | Goes with |
| --- | --- | --- | --- |
| `CloseBookWorker`, a Durable Object | One conversation: messages, photos in them, the model's steps | `company:<id>:conversation:<id>`, made by our code. It also remembers its one member | chat |
| `ReviewDrafts`, a Durable Object | One person's unsent answers to a month | `org:<id>:user:<id>` | shop, or 30 days |
| `Coordinator`, a Durable Object | One for everybody: stop switch, locks, counts. No records | each entry's name has the shop's ID | shop |
| `ReadDocument`, a Workflow | The reading of one paper: two IDs and counts, no words | its ID has the shop's, and a random part | by itself, after 1 day (7 if it failed) |
| `Dream`, a Workflow | A week's look at what could be learned: an ID, a date and counts, no words | its ID has the shop's. We never look one up by it | by itself, after 7 days |
| `MonthlyClose`, a Workflow | One close, and what each of its steps returned: lines and entries too | its ID has the shop's, and a random part. We look it up only through the shop's own `jobs` | shop, or 7 days after it ended (30 if it failed) |
| `RECEIPTS`, an R2 bucket | Photos of receipts, and files a shop imported | `company/<id>/` | chat: photos nothing in the books rests on. shop: all |
| `EVENTS`, a Queue, and its dead letters | IDs, and a WhatsApp message until it is read | the shop's ID in each message. A WhatsApp message has none: its number decides | by itself, within 4 days |
| The privacy filter, a container | Nothing: it reads a text, answers with positions, and keeps and logs neither | none needed: it can't tell shops apart, and has nothing to mix up | |
| Workers' logs | Kinds, IDs, counts, times. Never words | the shop's ID on each line about a job | by itself, within 7 days |
| AI Gateway | Counts, cost, model. Not the words: we send `cf-aig-collect-log-payload: false` | `company` and `job` in its metadata, IDs that mean nothing outside | by hand, in the dashboard |
| Caches | Nothing. Every page and answer says `no-store`, and gateway caching stays off | none needed | |
| MCP server and API | Nothing: they keep no state | the shop is in the token or the key | |

## Outside our walls

| Who | What passes through | Its key | Deletion |
| --- | --- | --- | --- |
| Anthropic, through AI Gateway | What the worker reads in a conversation, with names and numbers masked as far as the filter finds them, and photos as they are | none that we send | by their terms: `deletion.md` |
| Meta (WhatsApp) | Messages both ways, and photos | the phone number | in the person's own chat, and by Meta's terms |
| Email | Codes, and messages with links | the address | in the person's own mailbox |
| Stripe (payments) | The owner's card and invoices, on Stripe's own pages, and our ID of the shop. Which months were signed, and no record | their customer ID, in `subscriptions` | by hand at Stripe. Invoices stay as long as the law asks |
| The person's AI app (Claude, ChatGPT) | What our tools answered | their account there | by the person, in that app |
| A shop's own software | Months that moved | its key and address | by the shop |
