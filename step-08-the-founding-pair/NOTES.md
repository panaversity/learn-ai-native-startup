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

*(founder fills in, per rule: how the partner gave the yes, on what date. Example: "r01-r08: WhatsApp, 12 Dec, the partner replied 'theek hai' to each rule's text.")*

## Gilsdorf round (Claude's end-of-step check, 2026-12-10)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 6.5 | KSoR builds; governance proven to refuse any approver but the expert; 13 rules each with source and example. Loses a lot: 13 of 20 rules, 0 approved, contract and `founders.md` unsigned, no accountant. |
| Safety and privacy | 10 | Roles only (`human:expert`, `human:founder`); no names in any rule or example; no approval written by Claude; one rule left out because it was Claude's inference. |
| Clarity | 9 | One rule per file with the partner's words, example, open questions; implied rules marked; session guide ready. |

## Practice questions

Not taken. I chose to skip the practice questions for now.

## What I would do differently

*(founder writes one line)*

## Reflection

- **What I learned:** *(founder writes)*
- **What was hard and how I got past it:** *(founder writes)*
- **What I will learn next on my own:** *(founder writes)*
