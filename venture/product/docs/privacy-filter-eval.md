# Privacy filter evaluation

Draft, 20 Dec 2026. How well the personal-data filter finds what it should, measured
on our own field's text before we trust it. **The filter is a measured layer, never
anonymization and never a guarantee.**

## Method

- **Corpus:** `src/privacy/eval.ts` generates 100 labelled cases, 20 each of the
  field's shapes: an owner's WhatsApp-style message, receipt text, a bank line, an
  invoice, and clean text with no personal data. Every personal value is made up
  and inserted by the generator, so its exact position is known. It includes Latin
  and Urdu-script person names, initials, business names that look like people's
  names (not personal data), Pakistani phone and national-id formats, IBANs,
  card-like groups, `example.invalid` emails and test-range secrets.
- **Matching:** one-to-one, same label, and the detected span must cover at least
  half of the expected span. Misses are grouped by kind; every extra mark is listed.
- **Baseline (run 20 Dec 2026, `test/privacy/eval.test.ts`):** the fixed-format
  rules alone.

## Results: rules only (the baseline)

100 cases, 240 expected spans, 140 detected.

| label | true positives | false marks | missed | precision | recall |
| --- | --- | --- | --- | --- | --- |
| private_person | 0 | 0 | 100 | - | 0% |
| private_address | 0 | 0 | 0 | - | - |
| private_email | 40 | 0 | 0 | 100% | 100% |
| private_phone | 40 | 0 | 0 | 100% | 100% |
| private_url | 0 | 0 | 0 | - | - |
| private_date | 0 | 0 | 0 | - | - |
| account_number | 40 | 0 | 0 | 100% | 100% |
| secret | 20 | 0 | 0 | 100% | 100% |

Misses by kind: person-latin 60, person-initials 20, person-urdu 20.

Read honestly: the rules are exact on fixed formats and find **no names at all**.
The name work is the model's job, and it is not measured yet.

## Results: OpenAI Privacy Filter

**PENDING - not measured.** The filter model could not run in this environment yet:
the weights could not be downloaded (`huggingface.co` is unreachable from this
machine), and production runs it in a Cloudflare Container, which needs the
Workers Paid plan - this account is on the free plan. No number is written here
that was not measured. When it runs, this section gets precision and recall per
label, misses grouped by kind, and every false mark, from the same corpus and
scorer.

## Operating point per flow

**PENDING the model measurement.** Thresholds are `precise` 0.7, `balanced` 0.5,
`broad` 0.3 in `privacy-filter/src/schema.ts` as placeholders; the founder chooses
one per flow from the report, and the choice is recorded with the numbers behind it.

## Worker accuracy with and without masking

**PENDING.** It needs the worker's golden set (step 6/16) and a model key; the
privacy module is ready to run in both modes. No accuracy is claimed.

## Cost

**PENDING.** Cost per 1,000 messages needs a Container run and the Containers
pricing page; the instance type must be `standard-1` or larger (lite and basic
cannot hold the model).

## What this filter does not guarantee

- It is not anonymization: it marks spans, and it misses some (uncommon names,
  initials, regional naming conventions, other scripts and languages).
- It does not replace policy review, a lawyer's read of the privacy notice, or the
  other layers (least data, retention, deletion).
- Its label policy is fixed; changing what counts as personal data would need
  fine-tuning, which this academy does not do.
