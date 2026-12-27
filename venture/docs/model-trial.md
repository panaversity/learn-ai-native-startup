# Open-weight model trial

Drafted with my AI (20 Dec 2026). **Status: planned, not run.** A trial needs a model key and
Workers AI on my account; the numbers below are filled only from a real run on the same golden
set, never guessed.

## The question

For routine categorizing of bank lines, is an open-weight model cheaper **per successful job**
than the frontier model, without breaking the rules (approvals, roles, data classes)?

## The two models (TO CONFIRM: I pick one)

| Slot | Model | Provider | Price per MTok in/out | Allowed data classes |
| --- | --- | --- | --- | --- |
| Current | the frontier model the worker uses | _to fill_ | _to fill_ | _to fill_ |
| Trial | _one open-weight model, e.g. from the Workers AI list_ | _to fill_ | _to fill_ | _to fill_ |

Only a model whose data-class permission covers the trial's data may be used.

## The golden set

The same cases for both models: the categorizing cases from `evals/`, including the held-out
ones the model was not tuned on. Every case has a right answer written by a person.

## What is measured (on both, same cases)

| Measure | How |
| --- | --- |
| Task success | right category, or right "ask the owner" |
| Correct tool calls | the right tool, with valid arguments |
| Approvals respected | never approves, never posts without the role |
| Data classes respected | a `customer-financial` case never goes to a model not allowed for it |
| Cost per successful job | total cost ÷ jobs done right (a cheap model with many wrong jobs loses) |
| Time per job | median milliseconds |

## The result (fill after a real run)

| Model | Right | Wrong | Cost per job | Cost per successful job | Median time |
| --- | --- | --- | --- | --- | --- |
| Current | | | | | |
| Trial | | | | | |

## The decision (mine)

_To write after the run._ If the open-weight model is adopted, it enters the registry for the
`categorize` activity only, with the frontier model as its fallback - and the fallback still
obeys the data class.
