# Step 8: The Founding Pair

**Done when:** `venture/docs/founders.md` says who owns what, how we decide and settle disagreements, and the time each of us gives, and both founders have said yes to it; `venture/ksor/` holds twenty rules in my founding partner's words, each with an anonymized example and a source, and `ksor build` admits all twenty because the partner approved each one; and `venture/docs/review-contract.md` version 1 is signed by the partner.

> **Status: the record and the drafts are ready; every approval and signature is the partner's.** Claude created the KSoR, made the partner the only approval authority, drafted 13 rules from the notes of your two conversations with the partner (steps 1 and 4), and drafted `founders.md` and the review contract. **`ksor build`: 13 documents, 0 admitted**, exactly as it should be before the partner approves anything. Getting to twenty, the approvals and the signatures need real sessions with the partner (`FOUNDER-TODO.md`).
>
> **Accountant:** still none. The step expects one by now. The rules can be approved by the partner (the expert for the KSoR), but no rule reaches a customer until a qualified accountant (CA, ACCA or ICMA) also signs. This is the biggest open risk on the team.

## The README's prompts, one by one

**1. Start a new session.** *Asked:* read the brief and step 7's notes; what's needed first. *Did:* read them; the first need is the partner's time. Commands needing permission: `npx @panaversity/ksor@latest init ksor` and `ksor build` (local only, no account, no cost). *Why:* this step turns the partner's knowledge into a record the worker obeys. *Say:* "Step 8 puts my partner's judgment in a record that only my partner can approve."

**2. Draft who owns what.** *Asked:* `founders.md` with three sections, questions one at a time, both views where we disagree, a line that equity needs a lawyer, no legal terms. *Did:* drafted it from steps 1 and 7: the partner owns the problem, the rules, the review contract and the shopkeeper relationships; the founder owns the stack, specs and tests; both own evidence and decisions. Decisions are split into partner-alone, founder-alone and together. Hours: about 12 (you) and at least 6 (partner). Everything you two haven't said is *(to agree)*, including the busy-season minimum. A lawyer line is in; no legal terms. *Why:* most founding pairs break over a decision nobody said who owned. *Say:* "My partner owns how the work is done; I own how the software is built; money and customers we decide together."

**3. Capture the expert's rules.** *Asked:* create the KSoR, make the expert's role the only approver for `knowledge/rules/`, draft one document per rule from rough notes in the expert's words with an anonymized example and source, mark implied rules and identifying examples, add nothing not in the notes, never write an approval, run `ksor build`, list questions to reach twenty. *Did:*
- `npx @panaversity/ksor@latest init ksor` (ksor 0.0.61, needs Node 24). Removed the five starter pages about KSoR itself; rewrote `instance.md` for Ledger Desk.
- `.ksor/governance.yaml`: owner and only approval authority for `rules` is `human:expert`; one audience, `team`. `people.yaml` prints roles only.
- **13 draft rules** in `knowledge/rules/` from your notes only (step 1 interview; step 4 WhatsApp review): check the parchi then ask; shop running costs; household spending is personal; goods taken home at purchase rate; shared bills by calculation; a relative's pay; staff salary separate; hard cases to the accountant; daily sales one total; udhaar per customer; supplier dues per supplier; keep the parchi; correcting a wrong entry. The partner's own Roman Urdu words are quoted where the notes had them. Four are marked **implied** (r09, r11, r12, r13). Claude left out step 4's rule 7 (loans and udhaar are not expenses) because it was Claude's own inference, not the partner's. No example names a person or shop.
- Each document: `status: draft`, owner `human:expert`, sources naming the conversation, `generated` by Claude, open questions. **No approval anywhere.**
- `ksor build`: **13 documents, 0 admitted.**
- **Tested the wall** in a throwaway copy: an approval by `human:founder` was **refused** ("not in the approval authority set ... (human:expert)"); one by Claude's handle was **refused**; one by `human:expert` was admitted. (Two things found in ksor 0.0.61: scope paths are written `rules`, not `knowledge/rules/**`; a stable rule must carry `generated`.)
- `expert-session-guide.md`: how to go through the 13 with the partner, ten questions toward twenty, and how to record an approval honestly. *Why:* the worker may only act on what the expert approved; a draft never reaches it. *Say:* "Our record has thirteen draft rules and zero admitted, because my partner hasn't approved them yet, and the build refuses anyone else's approval, including mine."

**3b. "No expert yet?" prompt.** Not needed: the partner is the expert. The guide above replaces it.

**4. Write the review contract.** *Asked:* from the approved rules, a one-page v1: what's checked, which checks are pass-or-fail and which judgment, what's signed, what happens on rejection. *Did:* drafted `review-contract.md` with ten checks (seven pass-or-fail, three judgment), each tied to a rule, a sign-off line and five rejection steps. **Marked draft**, because no rule is approved yet; redo after approvals. *Why:* it's the promise of what a human checked before a customer sees a number. *Say:* "Before an owner sees a month, my partner checks ten things, and seven of them are simple pass or fail."

**5. Talk it through with your co-founder.** *Asked:* a neutral third co-founder asks each partner what they decide alone and together and what happens on disagreement. *Did:* the decision table and three suggested ways to settle a disagreement are in `founders.md` section 2, and a PENDING row is in the decision log. The conversation itself needs both of you, so it's yours. A question Claude would ask first: *"Partner: if the founder wants to launch and you think the books aren't ready, who wins?"* *Say:* "We wrote down who decides before we had our first fight."

**6. Improve, check and commit.** End-of-step round below; commit, tag and push are yours.

## How each rule was approved

**r01 to r13: the partner said yes to all 13, on 18 Dec 2026.** The founder's report, verbatim (19 Dec 2026): "rule 1 se 13 sub pe haan hai tareekh 18/12/26" and "ssare answers partner ne approve kye hain haan kaha hai". The rules' text was sent from `partner-pack.md` (the 13 rules as written, one "haan / badlao" per rule).
- *How it was given*: WhatsApp, 18 Dec (founder's words, added 20 Dec 2026).
- Done: the founder wrote the approval lines (`human:expert`) in all 13 rule files herself and ran `ksor build` (her commit 2efbe14, kept on this branch in 3f12e48).
- Done (20 Dec 2026): an ACCA qualified accountant reviewed all 13 rules on WhatsApp and confirmed them; the founder added the `verified: human:accountant` lines and rebuilt (13 of 13 admitted, her commits 2dc6292 and dcb170a). Redacted screenshot: `venture/evidence/ksor/accountant-signoff-redacted.jpg`.

## Agreed with the partner (WhatsApp, 11 December 2026)

Pasted by me, and his own words: disagreement rule 2 "haan"; if still stuck, "a" (wait a week, talk again); "6 ghantay /weekly"; complaints come to me ("ap directly baat karoge because app apne bnai hai maine just refer kia hai apko"); Ramzan and Eid: "Ramzan/Eid mai bhi mai time de skata hun lakin fix time nhi jab bhi farigh hua". Recorded in `founders.md`. Still open: his yes on the whole of `founders.md`, the 20 approved rules, and the signed review contract.

## Gilsdorf round (Claude's end-of-step check, 2026-12-10)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 6.5 | KSoR builds; governance proven to refuse any approver but the expert; 13 rules each with source and example. Loses a lot: 13 of 20 rules, 0 approved, contract and `founders.md` unsigned, no accountant. |
| Safety and privacy | 10 | Roles only (`human:expert`, `human:founder`); no names in any rule or example; no approval written by Claude; one rule left out because it was Claude's inference. |
| Clarity | 9 | One rule per file with the partner's words, example, open questions; implied rules marked; session guide ready. |

## Practice questions

**Score: 7 of 10.** Wrong: Q1 (Domain 2), Q3 (Domain 4), Q4 (Domain 2). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


Not taken. I chose to skip the practice questions for now.

## What I would do differently

(founder, 18 Dec 2026, her words) Main partner ke saath shuru mein hi roles aur business rules clear karti aur un se written approval leti.

## Reflection

- **What I learned:** "ye seekha k  founders.md kese bnaya jata hai jis me kaun kya karega, ikhtilaf kaise hal hoga." *(her words, 15 Dec 2026)*
- **What was hard and how I got past it:** "mushkil ye tha k partner ke 13 rules jo un se sign karwane hain unke pas jana or unki raaye lena" *(her words, 15 Dec 2026)*
- **What I will learn next on my own:** "aage ye seekhnege k interview kese lia jata hai" *(her words, 15 Dec 2026)*
