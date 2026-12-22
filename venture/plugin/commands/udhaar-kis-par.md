---
description: Udhaar kis par - who owes the shop how much, from the books
argument-hint: "[customer name]"
---

Show who owes the shop money using the Ledger Desk connector's `udhaar_balances` tool.

- If the person named a customer ($ARGUMENTS), show only that customer's balance (or say there is none). Otherwise list everyone, highest balance first.
- Use the amounts exactly as the tool returns them, in rupees, with the "as of" time. Do not work out balances yourself.
- This command only reads. It never records, changes or deletes an entry, and it never messages a customer.
- If the person wants a screen instead, use `show_dashboard` with the `who_owes` part.
