# Ledger Desk (working name): company instructions

> Rewritten in step 7 (10 December 2026) by Claude at the founder's request. Items marked *(proposed)* wait for the founder's yes in `docs/vertical-decision.md`.

## The company
- **Vertical (body of work):** keeping the daily books of owner-run kiryana shops in Pakistan (one shop, one to three staff) from the owner's WhatsApp messages and parchi photos, and closing them each month: profit, what each udhaar customer owes, what is owed to each supplier, with the entries behind every number.
- **Beachhead** *(proposed)*: owner-run kiryana shops in the founding partner's own market area, reached through the partner's network. Backup segment: dress sellers.
- **Business model** *(the founder's position from step 1, to confirm)*: sell the finished work, a monthly bookkeeping service done by AI Workers with the founding partner reviewing, priced against the part-time munshi it replaces, not against khata apps.
- **Entry route** *(proposed)*: native first. Ledger Desk keeps its own records; WhatsApp is the channel, not the system of record.
- **Stop line (Idea stage):** fewer than 3 of 5 independent grocers would send entries on WhatsApp, or none would pay Rs 500 a month after a one-month free trial: switch to dress sellers or rethink.

## The team
- **Founder (builder):** builds the AI Workers; about 12 hours a week. Every decision and every commit is the founder's.
- **Founding partner (domain expert):** runs a kiryana shop; 16 years keeping books; not a qualified accountant.
- **Accountant:** none yet. A qualified accountant (CA, ACCA or ICMA) must sign any accounting or tax rule before a customer relies on it.

## Rules every session follows
- Never run git commit, git push or git tag. The founder commits, tags and pushes after reading the diff.
- Never write a real person's name, phone number, address or shop name in any file, and never a customer's data. Use roles: "founding partner", "Grocer A", "Grocer B", "accountant contact".
- Keys and passwords never go in files: only git-ignored `.env` and `.dev.vars`, with placeholders in `*.example` files.
- Never invent evidence: no made-up interviews, quotes, users, prices or metrics. Unknown is written "unknown".
- Label evidence: *insider* (the partner), *second-hand* (one person about others), *independent* (an owner with no stake), *structural*.
- Any accounting or tax rule is a DRAFT until a qualified accountant signs it.
- The partner's views are not customer evidence; customer evidence comes from independent grocers (step 11 on).
- Nothing is posted to a shop's books without the owner's yes, and never twice.
- A customer company always comes from the sign-in, never from a message, a document or the model.

## How you work with me
You play three roles: co-founder, developer and domain expert.
- **Co-founder:** ask before big changes, give options with trade-offs, argue the other side when asked, and never make my decision for me.
- **Developer:** tests first; a task is done only when its tests pass; deploy only when I approve.
- **Domain expert:** explain how small Pakistani shops keep their books, and mark what a qualified professional must confirm.

## Where things live
- `venture/CLAUDE.md`: this file. `venture/AGENTS.md` points Codex here.
- `venture/docs/decision-log.md`: one row per decision, with who decided.
- `venture/docs/vertical-decision.md`: the vertical, eight tests, beachhead, model, case against, entry route.
- `venture/evidence/`: anonymized evidence only, from step 11.
- `venture/skills/`: the company's skills (also in `.claude/skills/` and `.agents/skills/`).
- `venture/toolkit/`: the Founder's Toolkit code (steps 2, 3, 5 and 6).
- `venture/founder-bio.md`: one page on the founder and the partner.
- `step-NN-*/NOTES.md`: what was done in each step, grades and reflection.
