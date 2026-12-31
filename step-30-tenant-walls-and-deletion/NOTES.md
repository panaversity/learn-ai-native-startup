# Step 30: Tenant Walls and Deletion — Notes

**Done when:** a test tries to cross between two shops in every store we have and fails to, on every push, and a made-up shop can be deleted with a record that shows each store was looked at afterwards.

**Status on 2026-12-25:** built and tested on this computer. Not run on a Neon branch or on real Cloudflare: there are no accounts. The founder chose the retention periods on 2026-12-31.

## What was done

- **The list:** `venture/product/docs/stores.md` names every table, object, bucket, queue and process, its key, and which deletion takes it. A test fails if one is missing there.
- **The suite:** `venture/product/test/cross-tenant/`, 61 tests, a step of its own in CI. It walks through every table, and through conversations, drafts, processes, photos, connections, logs, caches and the gateway.
- **The injected invoice:** a photo sent to shop A orders the worker to act on shop B, and the made-up model obeys. All of B's rows and files are the same afterwards.
- **Connections:** each shop's bank feed has its own secret, encrypted and bound to the shop. Before, all were worked out from one secret, and none could be changed alone.
- **Deletion:** one conversation, or the whole shop. `venture/product/docs/deletion.md`.

**Stores without a shop's key:** `whatsapp_codes` (a number that belongs to no shop yet), and a WhatsApp message in the queue. Both are looked up by the number.

**What surprised us:** two tables had walls that let nobody delete, not even the tables' owner. The first deletion stopped there. And a reviewer's note sat in three places we hadn't listed: the reason of a job, a status in the case file, and a message to the owner. A search for the words found them, and not the list we had written.

## The security reviewer's questions (instruction 6)

*The AI plays the reviewer. The founder answered in Roman Urdu on 2026-12-31; this is the AI's short translation.*

1. **How do you know that shop A can never see shop B's books?** The founder: 61 tests in `test/cross-tenant/` on every push, over every table and store, with a test that fails if a table isn't listed; the injected invoice; a secret of its own for each bank feed. And honestly: not yet on real Cloudflare or Neon, so "never" can't be claimed. *Reviewer: accepted, with two corrections. The tests do run on GitHub too, against a real Postgres. And they can't be run on staging, since they write rows of their own: `npm run check:walls` is for that, from outside, and it hasn't run on a real server.*
2. **How do you know that a lesson from shop A isn't used for shop B?** The founder: the test "one shop's lesson never comes up in another" finds nothing for B, by meaning or by words, even when B is told of A's lessons. It doesn't test two shops that learned the same lesson. *Reviewer: accepted, with one correction: it is B's question that was made the same as A's lesson, and not the two lessons. The gap was real, and there is a test for it now, in `test/learning/learning.test.ts`.*
3. **A shop left four months ago and doesn't believe that its data is gone. What do you show, and what is weak in it?** The founder: the table that `delete:company` prints, store by store, with what was found and that 0 is left; the test that looks for itself; and the periods. Weak: it ran on a local server and never on Neon or Cloudflare; a restored backup brings rows back, so the deletion must be run again; nobody is reminded to delete the books after 90 days; AI Gateway's counts go by hand. *Reviewer: accepted, with three corrections. The table in these notes is of a made-up shop: this customer must see the record of their own deletion. Their access log isn't kept for a year, since the founder decided that it goes within 30 days when a shop leaves. And what the founder didn't name: what Anthropic and Meta keep, we can't delete at all. The missing reminder was real, and is an alarm now.*

## A deletion, on a made-up shop

Printed by `npm run delete:company` against a local server and Postgres on 2026-12-25. Stores where nothing was found are left out here:

| Store | Found | Left |
| --- | --- | --- |
| Coordinator: locks and budget | 1 | 0 |
| Postgres: accounts | 1 | 0 |
| Postgres: company_ids | 1 | 0 |
| Postgres: members | 1 | 0 |
| Postgres: companies | 1 | 0 |

`test/deletion.test.ts` does the same with a shop that has conversations, photos, a close under way, a draft and a bank feed.

## Known gaps

- **Backups:** a restored database brings deleted rows back. The deletions must be run again, from the records kept outside.
- **The shop's copy has no photos.**
- **The books of a shop that has left aren't deleted by themselves after 90 days.** `npm run leave:company -- --overdue` deletes them, and an alarm reminds us.
- **AI Gateway's counts** must be deleted by hand.
- **The lessons weren't read:** the site can't be opened from the AI's computer.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Walls | 8 | Every table by a loop over the database's own list, so a new one can't be forgotten |
| Deletion | 7 | 12 tests that look for themselves, and one real run. Never on Neon |
| Honest limits | 8 | Written down one by one |
| Retention | 6 | The founder set the periods, and most run by themselves. No lawyer has seen them |

## Open, and only the founder can do it

- [x] **Decide how long each kind of record is kept:** 2026-12-31, the table in `deletion.md`
- [ ] Ask a lawyer and the accountant about these periods: whose duty is it to keep books for years, and may we keep them for 90 days when the owner says no?
- [x] Say how soon a deletion is done after somebody asks: 30 days for chats, feedback and the access log, 90 for the books, 2026-12-31. `npm run leave:company`
- [x] Answer the security reviewer's questions of instruction 6 yourself: 2026-12-31, above
- [ ] Run a deletion on a Neon branch from staging, once there is one
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-31, as the founder reports. Domains of misses: none
- [x] What I would do differently: show the retention periods and the deletion script to a lawyer before writing them. Let the deletion after 90 days run by itself on a schedule, since the books don't go by themselves. And try a deletion on a Neon branch first, not only on this computer

## Reflection

*The founder's words, sent in Roman Urdu on 2026-12-31 and translated by the AI.*

- What I learned: the walls must be tested wherever data goes, and not only in the database: Durable Objects, R2, logs, caches and AI Gateway. Each store has its own key and can leak in its own place. And a deletion isn't a script but a lineage: first find where the data went, then delete it in each place, then write down what can't be deleted.
- What was hard and how I got past it: two things. How long to keep the books when an owner asks us to delete, since the notice said 30 days and the law 6 to 10 years (*not checked yet*). I split it in two: chats, feedback and the access log within 30 days, and books, bills and approvals for 90 days, only as evidence for a dispute. And to accept that the biggest gap is backups: after a restore the deleted rows come back. We can't remove that, only write that the deletion must be run again.
- What I will learn next on my own: to confirm with a lawyer and an accountant whose duty it is to keep books for years, the shop's or ours too, and whether 30 and 90 days fit their law. And how the walls are tested on a Neon branch and on real Cloudflare.
