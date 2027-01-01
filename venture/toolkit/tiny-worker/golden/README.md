# The golden set

Twenty made-up bank lines for a made-up bakery: 15 common, 3 awkward and 2 costly to get wrong. Five are held out (`"held_out": true`): don't look at their results while improving the worker.

**The founder set every right answer on 2026-12-28, before any run.** The AI suggested none. On 2027-01-01, after the first score, the accountant went through them and agreed with all, as the founder reports. If the AI wrote both the answers and the worker, the score would only show that it agrees with itself. The eval refuses to run until every answer is there.

Use one of these exact names in `expected` (the bakery's chart of accounts, from `src/tool.ts`):

- `Cost of goods sold - Flour`
- `Cost of goods sold - Dairy`
- `Cost of goods sold - Packaging`
- `Rent`
- `Utilities`
- `Salaries`
- `Repairs and maintenance`
- `Insurance`
- `Advertising`
- `Software`
- `Bank charges`
- `Equipment (asset)`
- `Owner's money in or out`
- `Sales - Shop counter`
- `Ask a person`

Commit the answers before the first eval run, so the history shows they came first.
