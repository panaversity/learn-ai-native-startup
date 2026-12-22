# Spec: the spending question worker

A small worker to compare foundations with. Step 17 replaces this file with the spec of the real slice.

**Job:** answer one question for one shop: "What did we spend on supplies in this month?"

**Tool:** `supplies_spend({ month })`. Read-only. It adds up the shop's supplies purchases for the month, in code, from made-up records.

**In:** a question in plain words, and an operation ID that names it.

**Out:** `answered` with the text, or `unanswered` with a reason.

## Rules

1. The amount comes from the tool, never from the model's own knowledge.
2. The shop is the object's own name, set by our code. It is never a tool input, so the model can't ask for another shop.
3. No records for a month isn't the same as zero. Say that there are none.
4. Anything other than supplies spending is refused, and the tool isn't called.
5. Money is counted in cents, and shown with its currency.

## Failure tests

1. It answers from the tool.
2. It refuses a question outside its job, without using the tool.
3. It survives being killed mid-run, while the tool runs or while the model answers: the same question is finished without being asked again.
4. A tool input that names another shop, or a month that isn't one, is refused.
5. A month with no records isn't reported as zero.

The tests use scripted model answers, so they prove our code and the harness, not the model's judgment. The eval in `eval/` measures that.
