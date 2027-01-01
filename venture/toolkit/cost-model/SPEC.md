# Cost model: spec

**One job** is one shop's month, kept and closed. Drafted by the AI; the founder left the writing to it.

## Parts of a job

| Part | Needs a model? | A person reviews? |
| --- | --- | --- |
| Match bank lines to documents | No, plain code (step 3) | Only the exceptions |
| Sort lines into categories | Yes, small model | Samples |
| Explain exceptions and suggest an answer | Yes, larger model | Yes |
| Write questions to the owner | Yes, small model | No |
| Draft the month's summary | Yes, larger model | Yes |

- Model cost = items × (tokens in × input price + tokens out × output price), summed over the parts.
- Cost of a job = model cost + runtime + review minutes × the reviewer's hourly cost ÷ 60.
- Contribution = price − cost of a job. It may be negative.
- Everything is worked out in US dollars. The Pakistan case turns rupees into dollars, and back for the report, at one dated rate. Model prices sit in one object with the date they were read.
- Every input carries a label: `measured`, `quoted` or `guessed`. A `quoted` input names its interview ID.
- Wrong input (negative, or not a number) stops with an error.

## Tests

1. A job's cost is the sum of its parts.
2. A price below cost gives a negative contribution.
3. Changing one assumption changes only what it should: doubling review minutes doubles the review cost and leaves model and runtime cost alone.
4. A `quoted` input without an interview ID is refused.
5. A negative or non-numeric input is refused.
6. Pakistan, first price (added 2026-12-28): 45 minutes at PKR 2,500 an hour cost PKR 1,875, and every input is still `guessed`.
7. The sensitivity table halves and doubles each input, largest effect first.
