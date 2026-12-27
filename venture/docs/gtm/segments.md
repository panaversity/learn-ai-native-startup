# Segments

Draft, 22 Dec 2026, written with my AI from the files named on each line. **There is no paying
customer yet**, so no segment has a case result, a renewal or a measured CAC. What each segment
has is interviews, quoted prices other people charge, and a cost model. That is where it stands.

## How to read the labels

Every number and claim on this page carries one of these labels. The vocabulary is the one
`venture/docs/unit-economics.md` and `venture/docs/first-price.md` already use.

| Label | Means |
| --- | --- |
| **measured** | It happened and someone recorded it (for example, ten interviews were held). |
| **quoted** | A person named the figure; it is their number, not our result. |
| **estimated** | Our arithmetic on quoted or assumed inputs. It is a model, not a measurement. |
| **hypothesis** | The founder's working belief, written down to be tested. Not evidence. |
| **PENDING** | The number does not exist yet, and the source it must come from is named. |
| **UNSOURCED** | Nobody in our files supports this. Do not put it in a message. |

**Proof** on this page means one of three things, in this order: a signed pilot, a close a
customer signed, or a payment. Interviews are evidence of a problem, not proof of a sale. Today
we have interviews and nothing above them.

## The three segments at a glance

| | Independent retailers, 1-3 shops | Independent accounting firms and bookkeepers | Small service businesses |
| --- | --- | --- | --- |
| Role today | **Beachhead**: the segment we sell to | Partner and possible reseller, not a proven segment | Later expansion, not opened |
| Interviews | 10 **measured** (all ten are this segment) | 0 | 0 |
| Quoted monthly payments | 3 of 10 named one **quoted** | none | none |
| Paying customers | 0 | 0 | 0 |
| Signed pilots | 0 | 0 | 0 |
| Anonymized case result | none exists yet | none | none |
| Contribution known | **estimated** per shop-month | unknown | unknown |
| Decision status | Chosen 20 Dec 2026 (`vertical-decision.md`) | Open: partner or customer? | Not opened |

---

## Segment 1: Independent retailers with one to three shops (the beachhead)

### Size

- **2.7 million retail shops across Pakistan** - **quoted** from the Pakistan Bureau of
  Statistics Economic Census Report (PDF page 65 / printed page 42), opened 20 Dec 2026 and
  recorded in `venture/docs/market.md` section 3. This is the only sized figure we have.
- **How many of those have one to three outlets: UNSOURCED.** The census report does not say,
  and we have not counted. Do not quote a beachhead number until someone counts it from a
  register or an association list.
- **Shops we can reach today: 0 named.** `venture/evidence/discovery-tracker.csv` holds a header
  only, and contact details stay outside Git by rule (`venture/docs/outreach.md`).
- **What the plan assumes:** 50 customers at PKR 2,500 is PKR 1.5 million a year - an
  **illustration**, not a forecast (`market.md` section 3).

### The buyer and the users

- **Buyer: the owner-manager signs and pays.** A **hypothesis**, chosen 20 Dec 2026
  (`vertical-decision.md`, section 3). No interview asked who signs the cheque, so it is not
  tested. `market.md` section 4 keeps it as a hypothesis too.
- **Users:** the owner, plus an employee who enters daily sales. The interviews describe the split
  clearly: the employee enters daily sales, the owner verifies expenses and supplier payments,
  and an accountant reviews the summary (`synthesis-1`, INT-06; `synthesis-2`, INT-08 and INT-09).
- **A second person can block the purchase.** One owner said: *"I make the final decision before
  any business records are shared."* (`synthesis-2`, INT-04, **quoted**). Treat the owner as the
  buyer and as the gate.

### The problem in their words

Quoted from `venture/evidence/interviews/synthesis-2.md`, which quotes the anonymized notes. No
name, shop or city is recorded.

- *"Receipts organize karna, bank transactions match karna, expense categories select karna aur
  missing entries verify karna manually hota hai."* (INT-08, **quoted**.) In English: organizing
  receipts, matching bank transactions, choosing expense categories and checking missing entries
  is all done by hand.
- *"Matching bank transactions still requires manual checking."* (INT-09, **quoted**.)
- *"Getting the monthly report on time matters to me."* (INT-10, **quoted**.)
- The pattern across all ten: **daily sales recording mostly works; month-end is the hard part**
  - combining outlets, matching the bank, finding missing receipts, preparing the summary
  (`problem.md` v5, approved 20 Dec 2026).
- **Hours are unmeasured.** No interview recorded how long a close takes. Do not say "hours every
  month" in a message until one owner measures it.

### Proof, stated plainly

- **10 interviews, measured.** All ten are independent retail owners with 3-5 employees and 1-2
  outlets; the founder confirmed the notes as real participant responses with notes consent on
  20 Dec 2026 (`synthesis-2`, opening paragraph).
- **3 of 10 named what they pay a month: quoted.** About PKR 12,000 (INT-03), about PKR 15,000
  (INT-05) and PKR 12,000 (INT-10) - `synthesis-2`, assumption 3.
- **0 paying customers, 0 signed pilots, 0 letters of intent.** The pilot documents are drafts
  (`unit-economics.md` section 1; `pilot-terms.md`). Nothing has been delivered to a real shop.
- **0 anonymized case results.** A case result needs a close a customer signed. There is none.
- **No accountant has committed** to review our closes (`first-price.md`, "Not yet true";
  `vertical-decision.md` test 8 scores 1 for this reason). The review is promised in the offer and
  is not yet a capability. Anything a customer relies on waits for that signature.

### Contribution (from `unit-economics.md` and `first-price.md`)

| Line | Amount | Label |
| --- | ---: | --- |
| Price per shop per month | PKR 2,500 (~$8.93 at an assumed 280 PKR/USD) | **hypothesis** |
| Direct cost, one shop-month | $5.2075 | **estimated** (the review is 96% of it) |
| Contribution I, one shop-month | $3.7211 | **estimated** |
| Margin at PKR 2,500 | 41.7% | **estimated** |
| 50% margin floor | $10.42 (PKR 2,916.20) | computed from the estimated cost |
| 70% margin floor | $17.36 (PKR 4,860.34) | computed from the estimated cost |

Three things this says, in plain words:

1. **At the hypothesis price, the estimated margin is below both floors.** The cost is estimated
   and the price is a hypothesis, but on today's numbers PKR 2,500 does not reach a 50% margin.
2. **The review decides everything.** At double the estimated review cost, Contribution I is
   **-$1.2789** a shop-month. A measured review time is the next number to get
   (`unit-economics.md` section 3).
3. **A three-shop owner is three closes, not one bigger close.** Multi-outlet consolidation is
   out of the first slice (`scope.md`), so a three-shop owner buys three shop-months: about
   $11.16 of estimated contribution at the hypothesis price, and three times the review minutes.
   That is arithmetic on estimated inputs, not a quote.

### What would move this segment from hypothesis to proven

- One signed pilot agreement, then **one close the owner signs** (the order form and pilot terms
  exist as drafts; a signature is the founder's).
- A second month paid, which is the only honest retention signal (`metrics.md`).
- One measured review time, which replaces the guessed 30 minutes.
- One measured close time from the owner, which replaces the guessed hours.

### What would close it

- Owners will not share records with a new firm (the direct question was never asked -
  `synthesis-2`, "What to ask differently").
- The quoted payments turn out to be for tax filing only, not a monthly close.
- A measured review makes every shop-month loss-making and the price cannot move.

---

## Segment 2: Independent accounting firms and bookkeepers

**This is a partner and a possible reseller. It is not a proven segment, and today we have no
evidence about it at all.**

### Size

- **No count in our files. UNSOURCED.** `market.md` names local bookkeepers and accounting firms
  as a competitor tier and as a possible first customer, and gives no number. Do not size this
  segment from a guess.

### The buyer

- **Hypothesis: a firm's principal decides.** Nobody has been asked. This is an analogy from the
  retail owner, not evidence.
- A firm may also be the **reviewer** for a retail close, which is a different role from buying.
  Both roles are open decisions.

### The problem in their words

- **There is no quote, because there has been no interview.** The two syntheses say this
  explicitly: no bookkeeper or manager has been interviewed yet, so there is no segment
  comparison (`synthesis-1` and `synthesis-2`, "Patterns by segment").
- What we know is second-hand, from owners: an accountant already reviews the monthly records
  (INT-02), checks receipts and bank statements (INT-03), and prepares the monthly summary
  (INT-10). That tells us the firm is in the workflow. It does not tell us what the firm feels,
  wants or would pay.
- **Do not put words in their mouth.** A message to this segment may describe what owners told us
  and may ask a question. It may not claim to know the firm's problem.

### Proof, stated plainly

- **0 interviews, 0 firms, 0 partners, 0 paying customers.**
- **No accountant has committed** to review our work (`first-price.md`).
- **No price, no reseller terms, no partner agreement** exists for a firm. `pricing.md` leaves the
  pricing model open, and nothing in it covers a firm buying for many shops.
- **No proof that a firm would rather buy a close than do it.** The strongest argument against
  this segment is in our own file: firms already have the clients and the trust
  (`market.md` section 1), which is exactly why they may not need us.

### Contribution

- **Unknown. PENDING.** There is no unit, no price and no cost for a firm-bought close.
- If a firm bought closes at the same per-shop price, the arithmetic would be the per-shop
  contribution times the number of shops - but a reseller normally expects a margin, no discount
  is decided, and the review cost may sit with the firm instead of us. Any number here would be
  invented.
- **Capacity is the real question:** at the estimated 30 review minutes a close, twenty shops
  would be ten hours of review a month. That is arithmetic on an **estimated** number and it is
  the reason this segment cannot be priced before the review is measured.

### What would move it forward

- Two interviews with firm principals, anonymized, asking what they charge, what they would
  outsource and what they would check first.
- A founder decision on whether a firm is a **channel** (referral), a **reviewer**, or a
  **customer** - three different businesses, and only one of them is a segment.

---

## Segment 3: Small service businesses

**Listed because the step names three segments and `market.md` names this as an expansion path.
It is not opened, and there is nothing to sell to it yet.**

### Size

- **No count in our files. UNSOURCED.** `market.md` section 6 names "restaurants, clinics and small
  firms" as a later expansion and says each must be sized bottom-up before it is claimed.

### The buyer

- **Hypothesis: an owner-manager, by analogy with retail.** Not tested.

### The problem in their words

- **There is no quote, because there has been no interview.** All ten interviews are retail.
- A service business may have fewer receipts and more invoices, or the reverse. The cost model
  was built for a retail shop-month; applying it here is an **assumption**, and the review minutes
  could be quite different.

### Proof, stated plainly

- **0 interviews, 0 customers, 0 pilots.** Nothing.
- The only honest statement: we believe the same monthly close may fit, and we have not asked
  anyone.

### Contribution

- **Unknown. PENDING.** Same price hypothesis and same estimated cost would give the same
  $3.7211 a shop-month on paper - but the work is not the same work, so the cost is not the same
  cost. Treat it as unmeasured.

### What would open it

- Proof in segment 1 first: a signed pilot, a signed close, a second paid month, and a channel
  that beats the step 41 baseline. Then two or three interviews in this segment, and its own cost
  model from its own receipts.

---

## The rule for adding or opening a segment

A segment opens only when it has all four of these, in this order:

1. **Its own evidence**: interviews in that segment, anonymized, with the problem in the buyer's
   own words.
2. **Its own proof**: at least a signed pilot, and ideally a signed close.
3. **Its own message**: written in `venture/docs/gtm/messages.md`, using only facts we can show.
4. **Its own numbers**: a price, a measured cost, and a CAC that beats the step 41 baseline - and
   the baseline has to exist first (`venture/docs/funnel.md` is still a template, so today it
   does not).

The step's trap is opening three segments at once with one segment's proof. The pipeline code
enforces the first half of the rule: `venture/product/src/gtm/pipeline.ts` refuses a deal whose
segment is not one of the three above, so a new segment is a written decision, never a typo in a
tracker.

## Where each number comes from

- Interviews and quotes: `venture/evidence/interviews/synthesis-1.md` and `synthesis-2.md`.
- The problem statement: `venture/docs/problem.md` (v5, approved 20 Dec 2026).
- Beachhead, buyer and first price: `venture/docs/vertical-decision.md` sections 3 and 4.
- Market size and competitors: `venture/docs/market.md` sections 1, 3 and 6.
- Price, cost model and floors: `venture/docs/first-price.md`, `venture/docs/unit-economics.md`,
  `venture/docs/pricing.md`.
- Scope of the first slice: `venture/docs/scope.md`.
- Channels weighed: `venture/docs/channel.md` (the founder's choice is still blank).
- The funnel and its blank CAC: `venture/docs/funnel.md`.
