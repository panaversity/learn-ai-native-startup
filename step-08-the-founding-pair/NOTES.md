# Step 08: The Founding Pair

**Done when (drafted with my AI, confirm it is yours):** `venture/docs/founders.md` says who owns what, how we decide and the time each gives; `venture/ksor/` holds twenty rules with examples and sources, and `ksor build` admits none while they are drafts; `venture/docs/review-contract.md` v1 names the checks, the signer and who must sign before a customer relies on it.

## What I did (with my AI)

**19 Dec 2026**

- Initialized the approved knowledge record with `npx @panaversity/ksor@latest init ksor` in `venture/`.
- Rewrote `instance.md` for Ledger Desk (what the record covers and its boundary) and changed governance: `human:founder` is the approval and takedown authority. I removed the scaffold's sample documents and with them the `ksor-starter` producer (nothing of ours is approved by a tool).
- Wrote twenty rule drafts in `knowledge/rules/`, each with an example and a source, and each marked as an AI expert draft to verify: entity perspective, source documents, personal spending, capitalization, mixed use, transfers, refunds, duplicates, cash deposits, inventory, tax collected, fines, payroll, reconciliation, month close, ask when uncertain, books are the authority, cut-off, petty cash, owner equity. At that point no approval was written; the approvals below are mine, made on 20 Dec.
- `founders.md`: the ownership split, how decisions and disagreements are settled, the time table, and the lawyer note.
- `review-contract.md` v1: nine pass-or-fail checks, three judgment checks, the signer, rejection handling, and who must sign before a customer relies on it.

**20 Dec 2026**

- Set the builder's time in `founders.md` to about 10 hours a week (the expert's hours are agreed when one commits), and recorded it in the decision log.
- Chose the AI-expert approval route and recorded the final decision in `venture/docs/decision-log.md`.
- With my AI, opened the primary sources for rules 01, 04, 06, 07, 09, 10 and 18 and corrected the drafts where a source said something different (for example, IAS 2 cost formulas are paragraphs 23-25, not 18-19; IAS 16 says "used during more than one period", not "beyond a year").
- Approved all 20 rules myself as `human:founder` (I am the only approval authority until an expert commits). Seven carry "AI expert, verified against [source]"; thirteen carry an honest "not yet verified against the primary text" line instead.
- Signed `review-contract.md` v1 as founder (`human:founder`, 20 Dec 2026).

## Evidence

- `ksor build --instance instance.md`: **20 document(s), 20 admitted to a machine surface** (build id `sha256:d388aeff7910d648580f94aff40bbf6d77a59abdac1677450356139b42dbbdd1`). Before approval it was 20 drafts, 0 admitted.
- `format-checker`: ok — the record is well-formed.
- `.ksor/governance.yaml`: `human:founder` is the approval and takedown authority.
- Practice questions: **10/10**, no misses.
- The expert is not committed, so no rule has a qualified accountant's signature yet.

## NEEDS HUMAN (exactly what I must do)

1. Find and commit the **expert** (a qualified accountant): record their role, make it the approval authority, and have them re-approve the rules.
2. ~~Correct the **expert line** in `review-contract.md`: it currently says `signed: yes` although no expert has committed.~~ Done 22 Dec 2026: the file now reads `signed: no - awaiting a committed expert`.
3. Commit in GitHub Desktop, tag `step-08-done`, push.
4. Write the reflection below in my own words.

## Gilsdorf rounds

- **Round 1 (19 Dec): 8/10.** Strong: the KSoR is real and governed, the twenty rules each have an example and a source, no approval is self-written, and the build shows zero admitted. Below 9.5 because: no rule's source had been opened by the founder, the expert is absent, the hours were empty, and the review contract was unsigned.
- **Round 2 (20 Dec): 9/10.** Strong: all twenty rules approved by the founder in a governed record and admitted by the build, seven verified against primary sources with the text quoted, wrong citations corrected, the remaining thirteen honestly marked unverified, practice questions 10/10, and the decision log updated. Below 9.5 because: thirteen rules are still unverified against primary text, no qualified expert has signed anything, and the expert line in the review contract is wrong.

## Practice questions

Practice: 10/10
Missed: none

## What I would do differently

- Open each rule's source before approving it. I approved 13 rules whose sources I had not checked, and their Status lines now say "not yet verified"; next time I would keep them as drafts until each source was read.

## Reflection

- **What I learned:** an AI expert's rule is only a draft until I open its source. Checking the real text found real errors: IAS 2's cost formulas are paragraphs 23-25, and IAS 16 says items used in more than one period, not "beyond a year".
- **What was hard and how I got past it:** editing the KSoR frontmatter and status lines by hand was slow and easy to get wrong. I got past it by doing one rule at a time and having my AI run the format-checker and `ksor build` after each one.
- **What I will learn next on my own:** more of IAS 2 and IAS 16, and how to find a qualified accountant who can review the rules I could not verify.
