# Vertical decision

Draft (19 Dec 2026), finalized at the Idea gate in step 15. Every score is 0 (fails),
1 (unclear) or 2 (passes), with the evidence or the question a later step must answer.
Scores that rest on an opinion are 1 by rule, not 2.
Updated 20 Dec 2026: the founder chose the beachhead, the buyer and the first price
(section 3 and the decisions at the end); the scores above them are unchanged.

## 1. The body of work (one sentence)

**Keeping the books for independent retailers with one to three shops and closing them
by the fifth working day of each month**: the owner sends expenses (receipts, bank
lines), the records are kept, the month is closed, and the owner gets a review-ready
package plus straight answers about their money, for a monthly fee per business.

Not "AI for accounting" (an industry): the work, the buyer, the frequency and the
result are named.

## 2. The eight tests

| # | Test | Score | Evidence, or the open question for a later step |
| --- | --- | --- | --- |
| 1 | One body of work, not an industry | 2 | The sentence above names the work (keep and close the books), the buyer (independent retail, 1-3 shops), the frequency (monthly) and the result (a review-ready package). |
| 2 | Recurs often enough to matter | 2 | Bookkeeping is daily and the close is monthly, and the owner is on the same cycle every month. The recurrence is the business's own cycle, not a guess. |
| 3 | Costs the buyer real time or money today | 1 | Almost certainly yes (owners pay bookkeepers or spend evenings on it), but I have **no customer evidence yet**. Question for step 12: what do owners spend in time and money, measured? |
| 4 | A buyer with a budget can say yes without a committee | 1 | An owner-manager can decide alone. A working hypothesis was recorded on 20 Dec: the owner-manager signs and pays (see the decisions at the end). **No interview has yet confirmed who actually pays**, so the score stays 1. Question for step 12: who actually pays? |
| 5 | You can reach twenty buyers in a month | 1 | No contact list yet. Question for step 11: which list or association gets me to twenty? |
| 6 | A person can check the output | 2 | The first slice is a review-ready package with authority checks, audit evidence and the entries behind each answer; a bookkeeper or accountant can check each entry against its receipt and bank line. |
| 7 | You can get the data, with the rights to use it | 1 | Receipts and bank statements come from the owner under our agreement, but **no customer has given any yet** and no agreement exists. Question for step 12 and 26: will owners hand over their books, and on what terms? |
| 8 | A committed domain expert | 1 (required) | No human expert is committed yet. The AI-expert route is used, with a named route to a signature in the accountant review (`venture/evidence/accountant-review-draft.md`). Correction (24 Dec 2026): an earlier version of this row said "each rule source-checked"; that was not true - 13 of the 20 rules lacked primary-source verification at the step 08 review (see `venture/ksor/knowledge/rules/`). A 0 here would stop the vertical; this is 1, not 2, until a qualified person signs. |

Total: 11 of 16. The weak tests are the customer ones (3, 4, 5, 7), and they are what steps 11, 12, 26 and 27 exist to answer.

## 3. The beachhead

Candidates inside the vertical:

1. **Independent retailers with 1-3 shops.** Reach: trade associations and local retail groups; a shop owner's problem is monthly and painful.
2. **Independent bookkeepers** who each serve many small clients. Reach: their professional communities; they may be the stronger buyer because they already do the work.
3. **Small restaurants and cafes.** Reach: local food business groups; frequent cash and supplier flows.

**DECIDED (20 Dec 2026, the founder): start with 1, independent retailers with 1-3 shops.**
Why: it is the group the venture can learn the workflow from, the owner is one
decision-maker, and the later documents (the target profile, the market sizing) already
assume them.

- **The buyer is the owner-manager** (a hypothesis: they sign and pay; test 4 stays 1
  until an owner confirms it).
- **The first price is PKR 2,500 per shop per month** (a hypothesis, not a quote;
  `first-price.md` finds +$3.72 a month per shop at a 30-minute review, negative at 60).

What would change it: interviews showing owners don't feel the cost or won't share
their books, or that bookkeepers are the real buyer. The Idea gate (step 15) re-checks
this choice against interview evidence.

## 4. Work or software

**Sell the finished work** (already the venture's recorded direction in `venture/CLAUDE.md`):
keep the books and close them, priced per business per month, with an expert reviewing
what the customer relies on.

Why: the customer wants the result, not another dashboard; the work is checkable
(entries behind each answer); responsibility for quality is the company's; and the
price is tied to a result. What scales is the review, not the data entry.

What would change my mind: owners say they only want a tool and will do the work
themselves; expert review makes the margin impossible; or evidence shows the buyer
is a bookkeeper who wants software, not a firm.

## 5. The case against, and my answer

Five objections, most serious first, as a sceptical investor would put them:

1. **One mistake in someone's books is catastrophic, and nobody trusts a one-person AI firm with their money.** Evidence that would prove this wrong: a pilot where an owner signs off on a month's close and renews.
2. **Bookkeeping is a commodity: QuickBooks/Xero plus a cheap accountant already exists.** Proof otherwise: a measured time or cost saved per close, with the owner paying for it.
3. **You have no customer evidence, no channel, no certification.** Proof otherwise: interviews, a signed pilot, one repeatable channel.
4. **The AI can't be trusted to categorize; the error rate will be hidden in the "review".** Proof otherwise: a golden set with measured accuracy, and every entry traceable to its source.
5. **Retention will be poor once the novelty ends.** Proof otherwise: a pilot that renews, with the owner using it every month.

**The strongest is 1**, and my answer: trust is the product, not a feature. The first
slice is deliberately a *review-ready* package (authority checks, audit evidence,
replay-safe actions, human approval), a qualified accountant signs the domain rules
before a customer relies on them, and the pilot asks the owner to sign each close. If
an owner will not sign off a first close, objection 1 is right and the vertical must
change. That is what step 15's gate tests.

## 6. The entry route: piggyback first (a draft, confirmed at the Idea gate)

The four PPP questions for the systems my buyers already run (QuickBooks, Xero,
Shopify, Square, bank portals):

| Question | Answer | Why |
| --- | --- | --- |
| API maturity | Yes | QuickBooks Online and Xero have documented APIs; the banks are the weak part. |
| Marketplace presence | Yes | Each has an app marketplace where small businesses look for add-ons: the QuickBooks App Store, the Xero App Marketplace, the Shopify App Store, the Square App Marketplace. |
| Fragmentation | Yes | Many systems, each different, often more than one per shop. |
| AI applicability | Yes | The work is checkable against rules, and an expert can review it. |

**Route: piggyback first.** Reach customers where they already work, put one governed
door over the incumbents' systems (an adapter per vendor) with an expert AI worker on
top, and pivot to a direct channel only when measured triggers say it pays. Staying
expert-in-the-middle is a valid end state. Revisit this at every gate: it is a
decision with conditions, not a rule.

## Decisions (20 Dec 2026)

- **DECIDED - beachhead:** independent retailers with 1-3 shops (the founder; section 3).
- **DECIDED - buyer:** the owner-manager signs and pays (a hypothesis to test in step 12).
- **DECIDED - first price:** PKR 2,500 per shop per month (a hypothesis, untested; the cost model leaves +$3.72 a month per shop at a 30-minute review).
- **OPEN - input format** before the first workflow: receipts, bank CSV, spreadsheet or paper (`scope.md` leans on a message plus a receipt photo).
- **OPEN - the expert's sign-off:** a hired professional or the customer's own; no one has committed yet.
