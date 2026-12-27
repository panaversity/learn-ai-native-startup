# The dashboard's parts and data queries

Prepared by the AI on 21 Dec 2026 as a template. **The founder owns this file:** fill
section 1 from real requests, then confirm or change sections 2 and 3. Nothing here is
final until you say so, and the decision goes in `venture/docs/decision-log.md`.

## 1. What customers asked that no fixed screen answered

From your step 26 pilot feedback, the connector logs and the interviews. Write the
real question, who asked it, and where you saw it. Leave a row empty rather than
invent one.

The founder's list (21 Dec 2026). Origin not recorded yet - write it per row when known.

| Question (the customer's own words) | Asked by | Where it came from |
| --- | --- | --- |
| Compare this month with last | | |
| Which suppliers cost us most this quarter? | | |
| How much did we spend this month? | | |
| Show spend over the last six months | | |
| Which invoices are overdue? | | |
| How much do we owe in total, and to whom? | | |
| Did supplier costs go up since last month? | | |
| Show this week's closes for my shops | | |
| Which shop had the highest sales this month? | | |
| Is our monthly spend rising or falling? | | |

## 2. The approved parts (DRAFT - confirm or change)

The founder's mapping of the ten questions above (21 Dec), with what the product can
actually serve today.

| Part | What it shows | Data queries it may show | Served today? |
| --- | --- | --- | --- |
| `status_board` | Rows of state: close open/closed, pending question, records | `close_status` | Yes |
| `comparison` | Two figures side by side with their change | `monthly_cost` | Yes |
| `breakdown` | Ranked rows with their share (for example spend by supplier) | `spend_by_supplier` | Can be: aggregates the books the caller may read |
| `trend` | A series over time, as a table | `monthly_cost` | Yes |
| `list` | Items to act on; each opens the step 22 review screen | `open_questions` | Yes, for open questions |
| `total` | One number with its source | `monthly_cost`, `close_status` | Yes |

`status_board` is not in any of the ten questions above, but the step asks that the
step 22 status screen be rebuilt from the same parts - so it is proposed as the sixth
(and last allowed) part, for your confirmation.

## 3. The fixed list of data queries (DRAFT - confirm or change)

The model may only NAME one of these; the server runs it for the signed-in company.

| Query | Returns | Never |
| --- | --- | --- |
| `close_status` | This company's close state for the named period, its pending question, record count | Another company's close, or a company id from the model |
| `open_questions` | This company's open questions, with matter and period | Drafts, other companies, raw case text beyond the question |
| `monthly_cost` | This company's model cost this month and last, the delta, jobs, weekly series | Another company's usage, or a model-written query |
| `spend_by_supplier` | This company's own book entries for the period, summed by supplier, read through the door | A company id from the model; a write; raw entries beyond what the part shows |

**Not available in the product yet, so not on the list:**
- `overdue_invoices` - the product has no invoices module (question 5, and part of 6).
- `closes_this_week` - there is no per-shop, per-week close list (question 8).
- Sales per shop (question 9) - there is one company per call, and no sales-by-shop query yet.

## 4. TO CONFIRM (the founder's decisions)

- [ ] Are these the four to six parts your customers' questions need?
- [ ] Which data queries may the dashboard use? (This list is the security boundary.)
- [ ] Does `list` open the review screen, and does `status_board` show task status?
- [ ] Is any part really an open screen in disguise? (It must not be.)

## 5. What every part must never do

- Show a value the model supplied: every value comes from the server.
- Show another company's data: one company per call, from the sign-in.
- Run customer text as page code: it is always escaped text.
- Offer an action that skips the checked path: a list item opens the review screen,
  and the server checks each approval there.
