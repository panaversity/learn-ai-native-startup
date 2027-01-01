# Step 33: Security and Compliance as Product — Notes

**Done when:** an owner sees who got in and what changed in their shop and in no other, is asked every month whether the list is right, old data goes when the founder has decided its period, and each answer to a customer's security team points to evidence or says "gap".

**Status on 2026-12-25:** built and tested on this computer. **Not a certification, and nobody qualified has read the papers.**

## What was done

- **Four papers** in `venture/docs/security/`: the review against SOC 2's criteria, the page for customers, the companies that would see data, and 27 questionnaire answers. Most name a gap.
- **The access log:** sign-ins, roles, apps, phones, keys, feeds, documents, exports, deletions and our own emergency stops. The database writes most of it by itself, so a change made past our pages shows too, with "not known here" as the person. What happens to the books stays in the door's audit, and the owner's page shows both, side by side.
- **The monthly review:** owners get a message with counts, and confirm the list on `/access`. If it changed while they looked, they must look again.
- **Retention:** a class, a number and a job. The founder set the periods on 2026-12-31.
- **The deploy list** has a line that keeps the papers true.

**What surprised us:**

- A sign-in belongs to a person who may be in two shops. The log tells only the shop they opened. The other would learn when their accountant works for somebody else.
- Old messages can't simply be deleted. Their line is what stops us from sending them twice. So only the words go.
- The Worker may not say what is too old. If it could, whoever takes it over could delete the log that shows it.

## Known gaps

- We don't log what our own staff read in the database. Neon's own logs may show it on a paid plan. Not checked.
- A removal shows two lines: who asked, and that it happened. The database doesn't know the person behind the second.
- Failed sign-ins aren't in it: they belong to no shop. Only their number is limited.
- The official SOC 2 text and the suppliers' agreements weren't read, only summaries and their public pages through a search. The lessons couldn't be opened either.

## The buyer's three questions (instruction 6)

*The AI played an accountant with 20 shops. The founder's answers, sent in Roman Urdu on 2026-12-31, in the AI's short translation.*

1. **Who in your team can see my clients' books, and how would I know?** Access goes by role: the assigned reviewer and the founder. There is no full record of reads yet. It is our first gap, and we add it before the pilot. Then we can show who saw what, and when. *Buyer: this would lose the deal today. The honest gap keeps the talk going. To correct: the shop's owner and those they invite see the books too, and changes are logged already. Only our own reads aren't.*
2. **If the server dies tomorrow, how much is lost, and when are you back?** Books are in Neon, photos in R2. There are backups, but no restore was tried on a real server. The aim is 24 to 48 hours, without a guarantee until it was tested. *Buyer: half an answer. "How much is lost" wasn't said. To correct: nothing runs at Neon yet, so there are no backups of ours today, and photos in R2 aren't in the database's history.*
3. **You aren't certified, so why trust you?** We use SOC 2's criteria as our own checklist and have no certificate. Look at the controls: 61 tests between shops, roles, a proof of deletion, and answers with evidence. *Buyer: the best of the three. Left out here: "certification is planned". It isn't, by the founder's own decision of the same day, so we don't tell a buyer so.*

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| The three controls | 8 | `product/test/access/`; three protections removed on purpose, and each was noticed |
| Honest answers | 8 | Each has a file or says "gap" |
| The framework | 5 | From summaries, and chosen without a buyer |
| Ready for a buyer | 3 | No independent review, no region, no practised recovery |

## Open, and only the founder can do it

- [x] Which framework? SOC 2, as an inner checklist and without a claim, 2026-12-31. The interviews had nothing on security
- [x] The periods: `product/docs/deletion.md`
- [ ] A lawyer looks at the periods
- [ ] **Before the pilot:** a record of what our own team reads, and a timed restore on Neon
- [x] Practise with the AI as a procurement officer, and rank the gaps, 2026-12-31
- [ ] Read the agreements of Cloudflare, Neon and Anthropic before accepting them, and choose the regions
- [ ] A qualified person reads the four papers before a customer does
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-31, as the founder reports. Domains of misses: none
- [x] What I would do differently: first the framework's map, then the gaps in their order (reads, restore, outside review, lawyer, second person), and I would update the security page with every release, like code

## Reflection

*The founder's words, sent in Roman Urdu on 2026-12-31 and translated by the AI.*

- What I learned: compliance is product work. The controls are in the code, and the security page and the questionnaire change with each release. An AI saying "compliant" isn't a claim: a qualified person reviews it.
- What was hard and how I got past it: choosing the framework between SOC 2, ISO 27001 and Pakistan's draft law. The law hasn't passed, so it can't be one. I kept SOC 2 as an inner checklist and claimed nothing.
- What I will learn next on my own: a log of who reads what, a real test of restoring a backup, and a lawyer's review of the privacy notice and the terms.
