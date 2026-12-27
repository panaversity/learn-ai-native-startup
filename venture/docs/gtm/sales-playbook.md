# Sales playbook

Draft, 22 Dec 2026. One way of selling, from the first message to a signed order form, so that a
first salesperson - or the founder on a tired Tuesday - can do it the same way twice.

**The rules that sit above this playbook:**

- **The founder approves every message to a real person before it is sent.** No exception, and no
  batch approval of a sample.
- **No contact details in Git.** Names, numbers and emails live in the founder's private file,
  joined to a tracker id (`venture/docs/outreach.md`).
- **The founder checks the unsolicited-message rules** where the founder and the prospect live.
  This playbook does not state them.
- **No price, discount or term is offered in a message.** The founder decides those, in writing.
- **The AI never signs, never sends and never invents a result.**

The stages below are the same five stages the pipeline counts in
`venture/product/src/gtm/pipeline.ts`, so a deal's stage in the tracker and the weekly report mean
the same thing. Two playbook steps share one pipeline stage, and the table says which.

## The stages

| Playbook step | Pipeline stage | The question this step answers |
| --- | --- | --- |
| 0. Before contact: the list | - | Is this person allowed to hear from us, and do they fit? |
| 1. First contact | `first-contact` | Did one specific, honest message reach the right person? |
| 2. Reply | `reply` | Did they answer, and is there a reason to talk? |
| 3. Call | `call` | Do they describe the month-end problem in their own words? |
| 4. Sample month | `call` (same stage) | Would they trust the package enough to try it? |
| 5. Signed pilot | `pilot` | Have they agreed, in writing, to one shop and one month? |
| 6. First close signed | `pilot` (same stage) | Did the owner accept a real month? |
| 7. Order form and first payment | `won` | Is this a customer? |

A deal is "won" only at step 7. A pilot is not a win, and a friendly call is not a deal.

---

## Step 0: Before contact - the list

**What happens.** Build a list of shops or firms that fit segment 1 (independent retailers with one
to three shops), from an association, a referral or a public directory. Record only an id, the
segment, the channel and the date in Git; the contact details stay in the founder's private file.

**Exit criteria.** All four true:

- [ ] The shop is independent and has one to three outlets (from a public source or a referral).
- [ ] We have a lawful route to contact them, checked by the founder for the country.
- [ ] The tracker row exists with an id and a channel, and no personal detail in it.
- [ ] The founder has approved the first message for this batch.

**Materials.** `venture/docs/outreach.md` (templates and cadence), `venture/docs/gtm/messages.md`
(the buyer message), `venture/docs/gtm/brand-voice.md`.

---

## Step 1: First contact

**What happens.** One short message. It names the month-end work in the owner's words, asks one
question, and offers fifteen minutes. No attachment, no price list, no case study - we have none.

**Exit criteria.** One of:

- [ ] A reply that is not a refusal, or
- [ ] a clear no, recorded as `no` in the tracker, and no more messages.

**Materials.** The first message in `outreach.md`; the proof list in `messages.md`. Anything not
on that list does not go in the message.

**What we record.** Stage `first-contact`, channel, date, segment.

---

## Step 2: Reply

**What happens.** Answer within one working day. Ask two questions: who does the close today, and
what happens at month-end. Then propose a 15-minute call with two time options.

**Exit criteria.** A booked time, or a clear no.

**Materials.** `messages.md` (buyer and user messages); `venture/docs/gtm/brand-voice.md` for tone.

**What we do not do.** Send a deck, a price or a promise of a date. We do not have a delivered
close to describe.

---

## Step 3: The call

**What happens.** Twenty minutes, mostly listening. Four questions, in this order:

1. "Last month, how did your books get done, and who did them?"
2. "What was the slowest part of closing the month?"
3. "Last month, who checked the books, and how long did that take them?" (this is the number that
   replaces our guessed review time - `first-price.md`)
4. "What did you pay for that?" (asked plainly; three owners answered it, seven did not)

Then: show a made-up month if they ask, and agree whether a sample month is worth doing.

**Exit criteria.** One of:

- [ ] The buyer agrees to see a sample month on made-up data, or
- [ ] the buyer names what would have to be true for a pilot, or
- [ ] a clear no, with the reason recorded.

**Materials.** `venture/docs/gtm/messages.md`; the security page for the trust questions; the
outcome contract in `first-price.md` for "who answers for mistakes".

**What we record.** Stage `call`; the answers, anonymized, in the evidence folder - never a name.

---

## Step 4: The sample month

**What happens.** One made-up shop-month, prepared in the shape of the real package: the entries,
the exception list, the summary. A short walkthrough, then one question: "what would you check
first?" Their answer is the pilot's acceptance test.

**Exit criteria.** The buyer says what they would need before a pilot, and at least one of those
things is something we can do now.

**Materials.** The sample package (made-up data only); the exception list; `messages.md`.

**What we do not do.** Put a real receipt, a real bank line or a real name in the sample. Ever.

---

## Step 5: The signed pilot

**What happens.** The founder sends the pilot terms and the contract of success, both drafts
today, for one shop and one month. The sponsor is the person who can say yes. The reviewer is
settled in writing: the customer's own accountant, or one we have engaged - and **no accountant has
committed yet**, so this is an open item, not a promise.

**Exit criteria.** All three:

- [ ] A signed pilot agreement (the founder signs; the AI does not).
- [ ] A named sponsor who can say yes and answers when we are blocked.
- [ ] The first documents received, under the agreement.

**Materials.** `venture/docs/pilot-terms.md`, `venture/docs/contract-of-success.md`,
`venture/docs/privacy-notice.md`, `venture/docs/security/security-page.md`.

**What we record.** Stage `pilot`. A signed pilot is not revenue and does not count as a win.

---

## Step 6: The first close, signed by the owner

**What happens.** The month is prepared, the exceptions are listed, the owner reads it and signs
it. Corrections are recorded, not hidden.

**Exit criteria.** All three:

- [ ] The owner signed the close (with corrections noted, if any).
- [ ] Every exception is either answered or still visibly open.
- [ ] The review is recorded: who reviewed it, and when.

**Materials.** The close package; the review record; `venture/docs/renewal.md` for what comes next.

**What we do not do.** Call a close "delivered" before the owner signs it. Report the first close
as a case result only with written permission and no identifying detail.

---

## Step 7: The order form and the first payment

**What happens.** The order form is completed with the plan, unit, price and limits from
`pricing.md` - which is **not decided yet**, so this step waits on the founder. The customer pays
on our payment page. Then the deal is won.

**Exit criteria.** All three:

- [ ] A signed order form, with the price and plan written in it.
- [ ] The first payment received.
- [ ] The company set up with its own tenant and its own owner account.

**Materials.** `venture/docs/order-form.md`, `venture/docs/pricing.md`,
`venture/docs/customer-setup.md`, `venture/docs/terms.md`.

**What we record.** Stage `won` with `wonAt`. This is the only stage that counts a customer in
CAC, and the only one that makes a channel's CAC exist at all.

---

## The objections we have actually heard

Each answer uses only the proof list in `messages.md`. Where we have no proof, the answer says so.

### 1. "I already have an accountant."

**Heard:** in all ten interviews - an accountant already reviews the monthly records, checks
receipts and bank statements, or prepares the summary (`synthesis-2`, kill criteria: "all ten
already share records with an accountant"; for example INT-02, INT-03, INT-06, INT-10). This is
the most common thing an owner says, and it is true.

**The answer.** "Good - keep them. We prepare the month so their review is judgement rather than
matching receipts. They stay the person who signs the accounts; we hand them a package with the
evidence attached."

**Do not say:** "We replace your accountant." It is false, it is the fastest way to lose the
owner, and it is the fastest way to lose the accountant too.

### 2. "I'm not sure a bank statement is safe to share."

**Heard:** INT-04 - *"sometimes I am unsure whether a bank statement contains unnecessary personal
information"* (`synthesis-2`, evidence against assumption 2).

**The answer.** "You decide what you send, and you can start with one month. Before text goes to a
model, a filter marks personal data in it; it is a measured layer, not anonymization, and it
misses uncommon names. Your records are kept apart from every other company, and you can ask us to
delete them. We are not certified today, and our security page says exactly what we have and have
not done."

**Do not say:** "fully anonymous", "bank-grade", or "your data is completely safe". None of those
is true (`security-page.md`, "What we do not claim").

### 3. "I make the final decision before any business records are shared."

**Heard:** INT-04, in those words (`synthesis-2`).

**The answer.** "Yes. Nothing leaves your shop without your yes, and you approve the close before
anything is posted. That is the design, not a setting."

**Why it matters:** this sentence is the buyer's own rule. Agreeing with it costs nothing and
builds the trust the whole sale needs.

### 4. "What if it's wrong?"

**Heard:** the strongest objection in `vertical-decision.md` section 5: one mistake in someone's
books is serious, and nobody trusts a one-person AI firm with their money.

**The answer.** "I answer for mistakes. A mistake in our work is investigated, corrected and
documented. Every entry shows the receipt or bank line behind it, and anything unclear is flagged
for you instead of guessed. We do not promise zero errors; we promise that a wrong entry is found,
shown and fixed."

**Do not say:** "Our AI is 99% accurate." No accuracy number has been measured on real books
(`venture/docs/edge-cases.md` holds synthetic cases only).

### 5. "Why so cheap? What's the catch?"

**Heard:** not in an interview - `first-price.md` warns that a price this low can read as
unserious, because owners quoted PKR 12,000-15,000 a month for comparable work.

**The answer.** "PKR 2,500 per shop per month is a hypothesis, not a settled price. Here is what is
included: one shop's month kept and closed, prepared for your accountant, with the exception list.
Here is what is not: tax filing, payroll, inventory. On our estimated cost the review is most of
the work, and we have not measured it yet. If the price changes, you will be told in writing
before it does."

**Do not say:** "It's a special price for you" or "it will never go up". Both are promises the
founder has not made.

### 6. "Can you do my tax filing and payroll too?"

**Heard:** not as an objection, but as scope pressure. `scope.md` puts tax filing, payroll and
inventory out of the first slice.

**The answer.** "No. Your accountant keeps that. What we hand over is a clean month they can use."

### 7. "How fast can you close a month?"

**Heard:** INT-10 - *"Getting the monthly report on time matters to me."*

**The answer.** "The target is the fifth working day. We have not delivered a close yet, so that is
a target and not a record. In the pilot we agree the date in writing, and we tell you the same day
if we will miss it."

**Do not say:** "We close in three days." Nothing has been timed.

### 8. "Are you certified? Is this safe for our records?"

**Heard:** the security questions in `venture/docs/security/questionnaire.md`; no interview
answered them directly.

**The answer.** "We are not certified: no SOC 2, no ISO certificate, no audit report. Here is what
we have built and tested - the company's records kept apart with a database wall, an audit log,
every answer showing its entries - and here is what we do not claim. Read the security page; it
says the gaps too."

**Do not say:** "certification-ready", "enterprise-grade", or "bank-grade".

### 9. "Send me a proposal and a price list."

**Heard:** not in an interview; it is the most common way a call ends without a next step.

**The answer.** "There is one price today: PKR 2,500 per shop per month, as a hypothesis. After
our call I will send a short written proposal for your shop - what is included, what is not, and
the date we would aim for. The founder writes it; it is not a template."

**Do not say:** "I'll send a brochure." There is no brochure, and a brochure cannot answer their
month.

### 10. "AI can't do my books."

**Heard:** the general trust objection in `problem.md`, "The case against", point 5.

**The answer.** "It prepares, a person reviews, and you approve. The AI is not the thing that
signs your accounts. Would you like to see a made-up month and the list of things we could not
decide? That list is the honest part."

**Unproven:** that this convinces anyone. No owner has used the package yet. The made-up month is
the test.

### 11. "I'll think about it."

**The answer.** "Of course. What would you need to see to decide? If it is not for you, tell me and
I will close this for now." Then the second follow-up is the last one (`outreach.md` cadence: day
0, day 4, day 11, stop).

**Do not do:** a fourth follow-up, a discount, or a "just checking in" message with no new fact.

### The firm segment: no objections heard

There has been no interview with an accounting firm, so there are no objections to answer. The
questions to ask instead, in the first two interviews: what do you charge per client, what would
you outsource, what would you check before trusting a prepared month, and would you rather review
it or resell it? Record the answers as the segment's first evidence, not as a quote until they say
it in their own words.

---

## When to close the file

Stop, kindly, when one of these is true:

- The shop wants tax filing or payroll only.
- The owner will not share bank lines or receipts at all.
- The owner wants a price below the estimated cost, and the founder will not go there.
- The buyer cannot name anyone who can say yes.
- Two follow-ups have had no answer.

Record it as `no` with the reason. A closed file is a result, not a failure: it is how the segment
gets a real conversion rate instead of a hopeful one.

## What only the founder does

- Approves every message before it is sent.
- Makes the call, or decides who does.
- Sets the price, the discount and the terms.
- Signs the pilot and the order form.
- Decides whether a firm is a channel, a reviewer or a customer.
- Writes the decision-log row when the playbook changes.
