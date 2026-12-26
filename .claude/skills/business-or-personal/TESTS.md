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
