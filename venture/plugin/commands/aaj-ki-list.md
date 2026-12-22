---
description: Aaj ki list - today's udhaar and repayment entries with totals, from your shop's books
argument-hint: "[YYYY-MM-DD]"
---

Show the shop's list for one day using the Ledger Desk connector's `daily_list` tool.

- If the person gave a date ($ARGUMENTS), pass it as `day` (YYYY-MM-DD). Otherwise leave `day` out for today.
- Show the entries and the totals exactly as the tool returns them. Do not add, round or work out any number yourself.
- If entries are waiting for the owner's yes, say how many, and offer the `udhaar_review` screen. Never confirm an entry for the owner.
- If the tool says "not allowed", tell the person their role can't see this and stop.
