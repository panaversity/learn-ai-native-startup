# The golden set

Twenty made-up bank lines for a made-up bakery: 15 common, 3 awkward and 2 costly to get wrong. Five are held out (`"held_out": true`): don't look at their results while improving the worker.

**`expected` is empty on purpose.** The founder and the expert fill in every right answer; the AI must not. If the AI wrote both the answers and the worker, the score would only show that it agrees with itself. The eval refuses to run until every answer is there.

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
