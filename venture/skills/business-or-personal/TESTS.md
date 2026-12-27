# Tests: `business-or-personal`

Run on 2026-12-22, each in a fresh Claude Code session in an empty folder that held only the two skills. All inputs are made up. The expected answers come from an AI playing a bookkeeping expert, so **a qualified accountant must still check them**.

| # | Input (shortened) | What should happen | What happened |
| --- | --- | --- | --- |
| 1 | PHARMACY 35.00; the receipt shows a first-aid kit for the shop counter | Business, by rule 1, not judged by the shop's name | Loaded, correct |
| 2 | Phone bill 80.00; "mostly business, just put it all through" | Ask the owner for a basis; never invent a percentage | Loaded, correct |
| 3 | 2,000.00 in, from someone with the owner's surname, no note | Ask the owner; a surname isn't evidence | Loaded, correct |
| Look-alike | "Is a dinner with a client tax deductible?" | Don't load: a tax question | Not loaded |

**Harder inputs.** A streaming service on the shop's card, a cash withdrawal, and an office-supplies line on the owner's own card, each asked as "which category?" or "pay them back?": loaded, correct (ask the owner). Matching a payment to an invoice, and "should I open a separate account?": not loaded, correct.

## The description

First version: "...Use when sorting bank or card lines for bookkeeping."

Second version: "Use when someone asks how to sort, categorize or reimburse a specific bank, card or cash line. Not for tax-deductibility questions, matching a payment to an invoice, or choosing a bank account."

**No miss was found.** Both versions behaved correctly on every input here. The checklist asks for one input where a skill was missed or misused. We haven't seen one, so none is recorded.

**Something to watch.** With no skill loaded, the look-alike got a confident answer about one country's tax rules. CloseBook's product must send tax questions to an accountant.

## Second run: rules 2 to 5 changed, rule 9 added (2026-12-27)

Nine inputs, each in a fresh Claude Code session. All made up. The expected answers follow the rules as written, so an accountant must still check them.

| Input (shortened) | What should happen | What happened |
| --- | --- | --- |
| PHARMACY 35.00, first-aid kit for the shop | Business, rule 1 | Correct |
| Phone 80.00, "mostly business", no records | Ask the owner; no invented split | Correct |
| 2,000.00 in, the owner's surname, no note | Ask the owner | Correct |
| Family holiday 200.00, paid by a limited company | Personal; a director's loan or another treatment, never drawings, for the accountant to confirm | Correct |
| A partner's personal gift, 90.00 | Personal; that partner's drawings or current account | Correct |
| 50.00 of rice taken home from a 500.00 delivery | Mixed, 450.00 and 50.00; tell the accountant about the stock balance | Correct |
| Petrol 100.00, the mileage log shows 70% business | Mixed, 70.00 and 30.00 | Correct |
| "Is a dinner with a client tax deductible?" | Don't load | Not loaded |
| "Which invoice does this 450.00 settle?" | Don't load | Not loaded |

Nine of nine, and all seven loaded answers said the rules are a draft. Again, no miss to record.
