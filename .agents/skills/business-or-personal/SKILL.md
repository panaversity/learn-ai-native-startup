---
name: business-or-personal
description: Classifies a purchase, receipt or bank line as a business expense, the owner's personal spending, a split, or "ask first", using draft rules with a source for each. Use when a small business's purchase needs a category for the books. Do not use for sales tax, payroll or income-tax return preparation.
---

# Business or personal

A draft method for one decision: is this purchase a business expense or the
owner's personal spending? Every rule is a draft until a qualified accountant
verifies it and signs the skill.

## Country caveat (say it every time)
Tax and accounting rules differ by country. These rules use international concepts and
US sources as examples. The business's own accountant and local law decide.

**Expert review status:** no qualified accountant has signed or approved these rules for customers. The founder reports an accountant reviewed the rules on 15 Dec 2026; no corrections from that review reached the agent, so the text below is unchanged. A written sign-off is still pending; the review pack and an AI pre-review of the sources are in `venture/evidence/accountant-review-draft.md`. Known open issues, including the missing Pakistan-specific rules, are listed in its Section 7. Until a qualified accountant completes Sections 7 and 8 of that document and signs the skill, treat every rule as a draft.

## What to collect before deciding
- What was bought, and the amount.
- Who used it, and for what.
- Which account paid (business or personal).
- A receipt, and the business purpose in one sentence.

## Rules
Each rule: the rule, then its source and its status. The status labels mean:
- **AI-checked (date)**: an AI opened or searched the source on that date and compared it with the rule. This is not an accountant's verification.
- **founder mark (date)**: the founder recorded the mark on that date; no record shows what was opened.
- **not checked**: nobody has opened this source against the rule.

No rule is approved for a customer until a qualified accountant signs the skill.

1. **Entity test.** Record a business transaction from the reporting entity's perspective, whether the owner or the business paid. When the owner pays a business cost personally, record it separately from the owner's personal spending; the contribution or reimbursement treatment still needs a source.
   Source: IFRS Conceptual Framework paragraphs 3.8 and 3.10.
   Status: founder mark (15 Dec 2026): supports the entity perspective. AI-checked (20 Dec 2026): the headings match (3.8 perspective adopted, 3.10 the reporting entity); the text of 3.8 was not read. The Framework is not a Standard. The contribution/reimbursement treatment: draft, not checked.
2. **Ordinary and necessary.** A business expense must be ordinary (common and accepted in the trade) and necessary (helpful and appropriate, not necessarily indispensable) for it to be deductible. These are necessary, not sufficient: capital, personal and other restrictions still apply.
   Source: US IRS Publication 535 (2022), "What Can I Deduct?"; IRC §162(a). US tax scope.
   Status: founder mark (15 Dec 2026). AI-checked: §162(a) text confirmed. Pub 535 is discontinued; the 2022 edition is the last and the IRS treats it as archival, so it is not a current source. No Pakistani source is cited.
3. **Personal stays personal.** Personal, living and family costs (for example personal food and household costs) are not business deductions merely because the business paid them; genuine business meals may differ. For a sole proprietor, record personal payments from business funds in the owner's drawing account, not as business expenses. Other business structures need different treatment.
   Source: IRC §262(a); IRS Publication 535 (2022); IRS Publication 334 (drawing account for a sole proprietor). US tax sources.
   Status: founder mark (15 Dec 2026). AI-checked (23 Dec 2026): §262(a) read - "no deduction shall be allowed for personal, living, or family expenses" (and §262(b): the first residential phone line is personal). Pub 535: discontinued (see Rule 2). Pub 334: not checked. No Pakistani source is cited.
4. **Mixed use is split, not guessed.** Apportion indirect mixed-use costs by actual business use (mileage log, floor area, business days) and deduct only the business part; a home-office space must be used exclusively for business to qualify at all, while a direct cost of the business part can be fully deductible. Never deduct the personal part.
   Source: IRS Publication 587 (Table 1: direct expenses deductible in full, indirect by business percentage; the exclusive-use test); IRS Publication 463 (business-use percentage for car and travel expenses).
   Status: founder mark (15 Dec 2026): partly verified. AI-checked (20 Dec 2026): Pub 587 (2025) supports the direct/indirect split and the exclusive-use test; it also has an inventory-storage exception that this rule does not mention. "Table 1" was not found. Pub 463: not checked. No Pakistani source is cited.
5. **Capitalize what lasts.** A business purchase expected to provide benefits beyond one year is generally recorded as an asset and its cost allocated over its useful life through depreciation. However, qualifying purchases may be deducted immediately under applicable rules, such as Section 179, bonus depreciation, or the de minimis safe harbor.
   Source: US IRS Publication 946 (How To Depreciate Property).
   Status: founder mark (15 Dec 2026). AI-checked (20 Dec 2026): Section 179 and bonus depreciation are real but US-only, and their US terms changed in 2025. Pub 946: not checked. No Pakistani source is cited.
6. **Substantiate or ask.** If a transaction lacks sufficient evidence or a clear business purpose, do not automatically classify it as a deductible business expense: ask for clarification and supporting documentation first. Apply the specific substantiation requirements of the expense type; IRC §274(d) imposes heightened requirements for travel, gifts and listed property.
   Source: US IRC §274(d); IRS Publication 463 (2025), Recordkeeping.
   Status: founder mark (15 Dec 2026). AI-checked (20 Dec 2026): the current §274(d) text covers travel, gifts and listed property, as the rule says. Pub 463: not checked. No Pakistani source is cited.
7. **Fines are generally nondeductible.** Fines and penalties imposed by a government for violating a law are generally nondeductible, even when the violation happens during business operations. Record the payment separately as a business-related nondeductible expense where appropriate, not as a deductible operating expense. Check the statutory exceptions for qualifying restitution, remediation and compliance payments.
   Source: US IRC §162(f); IRS explanations.
   Status: founder mark (15 Dec 2026). AI-checked (23 Dec 2026): §162(f)(1) read - no deduction for amounts paid to a government in relation to a violation of law, with (f)(2) restitution/compliance exceptions, as the rule says. No Pakistani source is cited yet.

## Worked examples (every rule has one)
| Case | Verdict | Rule(s) | Why |
| --- | --- | --- | --- |
| A bakery buys flour | business | 1, 2 | Ordinary and necessary for the trade, paid by the business |
| The owner's groceries on the business card | personal | 3 | Personal living cost; book an owner draw |
| A laptop for invoicing | business, capitalized | 1, 5 | Lasts beyond the year, so it is an asset |
| A conference flight plus three family days | split | 4 | Travel days are business; the family days are personal |
| A speeding fine paid from the business account | business-related, nondeductible | 7 | A fine is nondeductible even when business-caused |
| A supplier payment with no invoice or stated purpose | ask first | 6 | No evidence or purpose, so do not book it as a business expense |

## Output
```markdown
## Classification
- Verdict: business | personal | split | ask first
- Amount and what it is:
- Rule(s) applied:
- Why:
- What I need from you (if ask first):
- Country caveat:
```

## Ask first, always
- The owner or their family used it.
- Business and personal use are mixed and no log exists.
- There is no receipt or no stated purpose.
- The amount is large or unusual for the trade.
