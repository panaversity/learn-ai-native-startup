# Step 33: Security and Compliance as Product — Notes

**Done when:** an owner sees who got in and what changed in their shop and in no other, is asked every month whether the list is right, old data goes when the founder has decided its period, and each answer to a customer's security team points to evidence or says "gap".

**Status on 2026-12-25:** built and tested on this computer. **Not a certification, and nobody qualified has read the papers.**

## What was done

- **Four papers** in `venture/docs/security/`: the review against SOC 2's criteria, the page for customers, the companies that would see data, and 27 questionnaire answers. Fifteen of the 27 name a gap.
- **The access log:** sign-ins, roles, apps, phones, keys, feeds, documents, exports, deletions and our own emergency stops. The database writes most of it by itself, so a change made past our pages shows too, with "not known here" as the person. What happens to the books stays in the door's audit, and the owner's page shows both, side by side.
- **The monthly review:** owners get a message with counts, and confirm the list on `/access`. If it changed while they looked, they must look again.
- **Retention:** a class, a number and a job. **No number is set,** so nothing is deleted yet: that is the founder's decision.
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

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| The three controls | 8 | `product/test/access/`; three protections removed on purpose, and each was noticed |
| Honest answers | 8 | Each has a file or says "gap" |
| The framework | 5 | From summaries, and chosen without a buyer |
| Ready for a buyer | 3 | No independent review, no region, no practised recovery |

## Open, and only the founder can do it

- [ ] **Which framework would your buyers ask about?** Decide it from the interviews. SOC 2 is the AI's stand-in
- [ ] **The periods**, with a lawyer: `product/docs/deletion.md`
- [ ] Practise with the AI as a procurement officer, and rank the gaps: instruction 6
- [ ] Read the agreements of Cloudflare, Neon and Anthropic before accepting them, and choose the regions
- [ ] A qualified person reads the four papers before a customer does
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
