# How personal data is handled before it reaches a model

This page is for buyers and their security reviewers who want the honest version of what
Ledger Desk does with personal data. It is checked against
`docs/privacy-filter-eval.md` and `docs/personal-data-flows.md`. Read it as engineering
notes, not as legal advice.

## The short answer

Before text goes to a model, a filter marks personal data in it, and the mapping from
placeholder to real value is kept in your company's own database rows under row-level
security. This is a **measured layer, not anonymization, and not a guarantee**. We say
what was measured and what is still pending.

## What the filter is

- The OpenAI Privacy Filter: open-weight, Apache 2.0 licensed, and a preview. In production
  it runs through Transformers.js in a Cloudflare Container beside the Worker, because its
  weights do not fit inside a Worker.
- Fixed-format rules for things a pattern can find: emails, phone numbers, account numbers
  and key-shaped secrets.
- Labels: person, address, email, phone, URL, date, account number and secret.
- Three operating points - precise (0.7), balanced (0.5) and broad (0.3) - are
  **placeholders** until the model is measured. The founder will choose one per flow from
  the report, and record the numbers behind the choice.

## What we measured: the rules baseline

The evaluation corpus is 100 generated cases, 20 each of the field's shapes: an owner's
WhatsApp-style message, receipt text, a bank line, an invoice, and clean text. Every
personal value is made up and inserted by the generator, so its exact position is known.
It includes Latin and Urdu-script names, initials, business names that look like people's
names, Pakistani phone and national-id formats, IBANs, card-like groups,
`example.invalid` emails and test-range secrets.

Run on 20 December 2026, with the fixed-format rules alone: 240 expected spans, 140
detected.

| Label | Found | Missed | Precision | Recall |
| --- | --- | --- | --- | --- |
| Email | 40 | 0 | 100% | 100% |
| Phone | 40 | 0 | 100% | 100% |
| Account number | 40 | 0 | 100% | 100% |
| Secret | 20 | 0 | 100% | 100% |
| Person name | 0 | 100 | - | 0% |

There were no false marks in the baseline. Read honestly: the rules are exact on fixed
formats and find **no names at all**. Finding names is the model's job, and it is not
measured yet.

## What is not measured yet

- **The filter model.** It could not run in our environment: the weights could not be
  downloaded, and production runs it in a Container that needs the Workers Paid plan. No
  precision or recall number for it is claimed here.
- **The operating points.** The thresholds are placeholders until that run.
- **The worker's accuracy** with and without masking.
- **The cost** per 1,000 messages.

## What the filter cannot do

- It is not anonymization: it marks spans, and it misses some - uncommon names, initials,
  regional naming conventions, other scripts and languages.
- It does not replace policy review, a lawyer's read of the privacy notice, or the other
  layers: least data, retention and deletion.
- Its label policy is fixed; changing what counts as personal data would need
  fine-tuning, which we do not do.

## Where personal data can flow

The flows are listed in `personal-data-flows.md`: text going to a model provider for
categorizing, book questions and the close; the AI app you use; logs; the AI gateway;
WhatsApp; receipts in R2; the records in Neon; the approval link; and the evaluation
corpora (which hold no real personal data). For each flow, the choice of what to do -
pass, mask, mask and restore, route or refuse - is a founder decision that is recorded per
row, and several rows are still empty. The retention of the placeholder mapping is also
still to be decided, with a reason.

## What is verified today

- The placeholder table has the company as tenant key, forced row-level security, a
  per-company retention purge and company deletion, all with tests.
- The mapping is not yet included in the company deletion scripts.

## What we do not claim

We do not claim anonymization, and we do not claim a guarantee. The filter is one layer
beside least data, retention and deletion - and the model half of it is still to be
measured.
