# SPEC: cost model for one Ledger Desk job

One job = one month of books kept and closed for one small shop. The model computes the job's cost in
integer micro-dollars (1e-6 USD), so sums can't drift, and the contribution at a price per result.

## The parts of a job

- **Kinds of work**, each with items per job, how many items need the model (the rest is plain code),
  tokens in and out per item, and the model it runs on:
  1. categorize transactions
  2. match bank lines
  3. chase exceptions
  4. prepare the month's reports
- **Runtime** per job: minutes and cost per minute.
- **Review**: minutes per job and the reviewer's hourly cost.
- **Prices**: one place, with the date read.

Every input carries a label: **measured**, **quoted** or **guessed**.

## The three tests I want (written before the code)

1. A job's total cost is exactly the sum of its parts (model + runtime + review) for one worked example,
   with the arithmetic named.
2. A price below the cost gives a negative contribution.
3. Doubling the review minutes changes the review cost and the total, and leaves the model and runtime
   costs unchanged (one assumption changes only what it should).

## Out of scope

Fixed costs (the founder's time, subscriptions), taxes, and multiple customers. One job, one month.
