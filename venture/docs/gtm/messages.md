# Messages

Draft, 22 Dec 2026. One page per audience inside each segment: the problem in their words, the
result, the proof, and the next step. **Every line here uses only a fact from the proof list
below. Where there is no proof, the line is marked UNPROVEN and must not be sent as if it were
true.** The founder approves every message to a real person before it goes out
(`venture/docs/outreach.md`; step 48's rule).

## The proof list (everything we may honestly say today)

| # | Fact | Label | Source |
| --- | --- | --- | --- |
| P1 | Ten interviews were held with independent retail owners with 1-3 shops | **measured** | `venture/evidence/interviews/synthesis-2.md` |
| P2 | Three of those owners named what they pay a month: about PKR 12,000, about PKR 15,000, and PKR 12,000 | **quoted** | `synthesis-2.md`, assumption 3 |
| P3 | The work is split between an employee who enters daily sales, the owner who checks, and an accountant who reviews the month - the approved v5 problem statement, as the owners described it | **measured** (as reported by the owners) | `venture/docs/problem.md` v5; `synthesis-1.md`, `synthesis-2.md` |
| P4 | The hard part they describe is month-end: combining records, matching the bank, finding missing receipts, preparing the summary | **quoted** | `synthesis-2.md`, INT-08 and INT-09 |
| P5 | Our price is PKR 2,500 per shop per month, and it is a hypothesis nobody has accepted or refused | **hypothesis** | `first-price.md` |
| P6 | On paper, one shop-month leaves about $3.72 at that price, and the review is 96% of the cost | **estimated** | `unit-economics.md` section 2 |
| P7 | The product is built and tested in our repository: records kept per company with a database wall, an audit log, and every answer showing its entries | **built and tested, not yet run for a customer** | `venture/docs/security/security-page.md`; `venture/product/test/` |
| P8 | We are not certified: no SOC 2, no ISO certificate, no audit report | **measured** (a fact about us) | `security-page.md`, "What we do not claim" |
| P9 | No accountant has committed to review our closes yet | **measured** (a fact about us) | `first-price.md`, "Not yet true" |

**Not on the list, so not in any message:** a customer, a pilot, a case result, hours saved, a
percentage faster, a renewal, revenue, a certification, an accountant's endorsement, a market
share, or a number of shops with one to three outlets.

---

## Segment 1: Independent retailers with one to three shops

### To the buyer (the owner-manager)

**The problem in their words.** *"Receipts organize karna, bank transactions match karna, expense
categories select karna aur missing entries verify karna manually hota hai."* - organizing
receipts, matching bank transactions, choosing categories and checking missing entries is all done
by hand (INT-08, **quoted**). And: *"Getting the monthly report on time matters to me."*
(INT-10, **quoted**).

**The result.** One shop's books kept and one month closed, prepared for your accountant, with the
entries behind every figure and a list of what we could not decide. You approve the month before
anything is posted.

**The proof.**
- Ten owners described this month-end work to us, and three named what they pay for it today:
  about PKR 12,000, about PKR 15,000, and PKR 12,000 (**quoted**, P1-P2).
- Our price is PKR 2,500 per shop per month. That is a **hypothesis**: nobody has accepted or
  refused it yet (P5).
- **UNPROVEN:** that we finish by the fifth working day. No close has been delivered, so this is a
  target, not a record.
- **UNPROVEN:** that an accountant reviews your close. The review is in the offer and no
  accountant has committed yet (P9).
- What is real: the records are kept apart per company with a tested database wall, and every
  answer shows its entries (P7). We are not certified (P8).

**The next step.** Fifteen minutes on a call, then a sample month on made-up data so you can see
the package before you share anything. Nothing is sent to your accountant, and nothing is posted,
without your yes.

### To the user (the person who enters the sales and finds the receipts)

**The problem in their words.** The daily entry is not the complaint - employees use the same
format and it works (*"Daily sales entry is consistent because employees use the same format."*,
INT-09, **quoted**). The complaint is the pile at month-end: missing receipts, unmatched bank
lines, categories chosen by hand (P4).

**The result.** A short list of what is missing and what is unclear, sent to you in one message,
instead of a hunt through the month. You answer the questions you can and pass the rest to the
owner.

**The proof.**
- Owners described exactly this hunt in the interviews (P4, **quoted**).
- **UNPROVEN:** that our list is shorter or faster than doing it by hand. Nobody has used it yet.

**The next step.** Show the person who does the entry a sample question list from a made-up month,
and ask one question: is anything on this list wrong or missing?

### To the partner (the accountant who reviews, and the association that introduces us)

**The problem in their words.** From the owners, not from the accountant: the accountant already
reviews the monthly records, checks receipts and bank statements, and prepares the summary
(P3, **quoted** as the owners described it). We have not interviewed an accountant, so we do not
claim to know their view.

**The result.** A prepared month that arrives with its evidence: every entry traceable to a
receipt or a bank line, exceptions listed instead of guessed, and a summary ready for your review.
Your name stays on the review; the judgement stays yours.

**The proof.**
- Ten owners described an accountant in this exact role (P3).
- **UNPROVEN:** that the package saves you time. No accountant has reviewed one.
- **UNPROVEN:** that we are worth introducing to your clients. We have no customer and no case
  result.
- **Open, and the founder's decision:** whether a firm is a partner, a reviewer or a customer.
  Nothing here offers terms, a discount or a reseller agreement, because none exists.

**The next step.** Twenty minutes to show a made-up month and ask what you would check first. If
it is not useful, say so and we will not ask again.

### To the investor

**The problem in their words.** Small retailers' month-end is manual: receipts, bank matching,
categories, missing entries, and a report that is wanted on time (P4, **quoted**). Ten owners
described it without being led to it (P1).

**The result we are building.** A monthly close sold as finished work per shop, with a person
accountable for the review, priced per shop per month.

**The proof, and its limits.**
- Ten interviews, three quoted monthly payments, a cost model, and a tested product core
  (P1-P3, P6-P7).
- **No paying customer. No pilot. No revenue. No CAC. No LTV. No retention.** Those are not small
  gaps; they are the next four things to close.
- The cost model says the review is 96% of the cost, and at double the estimated review cost the
  contribution is negative (P6). That is the risk we are measuring next.
- The beachhead's size is not known: 2.7 million retail shops is the census figure, and how many
  have one to three outlets is **UNSOURCED**.

**The next step.** Not a raise. A conversation after the first signed pilot, with the measured
review time and the first signed close in hand. Before that, the honest answer to "how is it
going?" is: ten interviews, nothing sold.

---

## Segment 2: Independent accounting firms and bookkeepers

**Read this first: there has been no interview in this segment.** Nothing below is in their words.
The problem statement is ours, and it is marked as such. A message to a firm may describe what
owners told us and may ask a question; it may not claim to know the firm's problem.

### To the buyer (a firm's principal)

**The problem, in our words, not theirs (UNPROVEN).** A firm's month-end is repetitive: the same
checks, the same missing receipts, the same chasing, for many small clients at once. We have not
asked a single firm whether that is true for them.

**The result.** A prepared close per client, with the evidence attached, so your reviewer spends
time on judgement rather than on matching receipts.

**The proof.**
- Ten owners told us an accountant already does this review (P3, **quoted** from the owners).
- **UNPROVEN:** everything about the firm's side - their cost, their margin, their interest.
- **UNPROVEN:** that we can serve many shops per firm. At the estimated 30 review minutes a close,
  twenty shops is ten hours a month, and that estimate has never been measured.
- **No price exists for a firm.** No discount, no reseller terms, no agreement.

**The next step.** One question, not a pitch: what takes the most time in your clients' close?
If the answer is useful to you, we will show a made-up month.

### To the user (the firm's bookkeeper)

**The problem, in our words (UNPROVEN).** The person who does the matching gets a package from
someone else and has to trust it or redo it.

**The result.** Every figure carries its evidence, so checking is reading rather than redoing.

**The proof.** **UNPROVEN.** No bookkeeper has seen the package.

**The next step.** Show one made-up close and ask what would make it untrustworthy.

### To the partner (the firm as a channel, or as our reviewer)

**The problem in their words.** None recorded. This is the role the venture has not decided: a
firm may introduce clients, review our closes, or buy the work. Each is a different business.

**The result.** If the firm reviews: a prepared month and a clear list of exceptions, with the
review recorded. If the firm introduces: a named introduction and a close the client signs.

**The proof.**
- **UNPROVEN:** that either arrangement is worth a firm's time.
- **No reviewer has committed** (P9). This message is the ask, not a claim.

**The next step.** A conversation about the reviewer role first, because the product needs it
before it needs a channel.

### To the investor

**The problem in their words.** None recorded, and that is the point: this segment is a hypothesis
with a plausible reason (firms already hold the clients and the trust - `market.md` section 1) and
no evidence.

**The result, if it works.** One buyer for many shops, which is the cheapest way to grow a
per-shop business.

**The proof.** None. Zero interviews. Zero firms. No price, no terms. The counter-argument is in
our own file: firms may not need us at all.

**The next step.** Two interviews before any spend. If a principal will not give twenty minutes,
the segment is not real yet.

---

## Segment 3: Small service businesses

**No interview has been held in this segment either.** Everything below is a hypothesis built on
the retail work, and it is marked as one.

### To the buyer (the owner-manager)

**The problem, in our words (UNPROVEN).** A service business's month-end has the same shape as a
shop's - receipts, bank lines, categories, a summary - with invoices in place of some cash sales.
We have not asked anyone in this segment.

**The result.** The same monthly close, prepared for the owner's accountant, with the entries
behind each figure.

**The proof.** Only by analogy, which is not proof: ten retail owners described the month-end
problem (P4). **UNPROVEN** for this segment. The cost model was built on a retail shop-month and
may not fit.

**The next step.** A fifteen-minute conversation about how their month actually closes, before
any offer is made.

### To the user

**The problem, in our words (UNPROVEN).** The person who keeps the paperwork is the one who feels
the month-end pile.

**The result.** One short list of what is missing, instead of a search.

**The proof.** **UNPROVEN.** Nothing has been shown to anyone in this segment.

**The next step.** Show a sample question list and ask whether it matches their month.

### To the partner (their accountant)

**The problem in their words.** None recorded.

**The result.** A prepared month with evidence, ready for review.

**The proof.** **UNPROVEN**, and the same open reviewer question as segment 1 (P9).

**The next step.** Ask what they would check first in a prepared month.

### To the investor

**The problem in their words.** None recorded.

**The result, if it works.** The same product and the same close, sold to a second kind of small
business once the first segment is proven.

**The proof.** None. This segment is listed so the plan is honest about where growth could come
from, not because it is ready.

**The next step.** Nothing until segment 1 has a signed pilot and a measured cost.

---

## Lines we will not use, and why

| Line | Why not |
| --- | --- |
| "We help shops close their books 10x faster." | No close has been timed. 10x is invented. |
| "Trusted by shop owners across the city." | No customer, no permission, no case result. |
| "Bank-grade security" or "fully anonymous". | We are not certified, and the privacy filter is a measured layer, not anonymization (`security-page.md`). |
| "Our accountant reviews every close." | No accountant has committed (P9). Say "a person reviews it, and we are recruiting that reviewer". |
| "We close by the fifth working day." | A target, never delivered. Mark it UNPROVEN or leave it out. |
| "AI does your bookkeeping, no accountant needed." | The opposite of the offer: the review is the product. |
| "Only PKR 2,500 - a fraction of what you pay now." | True arithmetic on quoted numbers, and it reads as a claim about their bill. Say the price plainly and let them compare. |
| "QuickBooks is unreliable." | Competitor claims must be sourced and dated. Our G2 excerpts were never verified (`market.md` section 2). |
| "Book a demo" as the only ask. | The first ask is a question about their month; a demo is the second step. |

## How to use this page

1. Pick the segment and the audience. If the segment is 2 or 3, the problem line must say it is
   ours, not theirs.
2. Use only proof-list facts. If a sentence needs a number that is not on the list, cut the
   sentence or mark it **UNPROVEN** in the draft and ask the founder.
3. Keep the next step small: a question, fifteen minutes, a made-up month. Never a signature in
   the first message.
4. The founder reads the final text before it is sent, every time.
