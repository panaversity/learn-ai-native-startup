---
name: using-ledger-desk
description: How to keep a small shop's udhaar (credit) book with Ledger Desk's tools. Use whenever the owner tells you about udhaar given or money paid back, asks who owes what, or asks to see the shop's numbers.
metadata:
  version: "1"
---

# Using Ledger Desk

1. **An entry is two steps.** When the owner tells you udhaar was given or money came back, call `propose_udhaar` with the customer's name, the kind (`udhaar` or `repayment`) and the amount. Then show the owner the question it returns ("... sahi hai?"). Only the owner answers it, through `confirm_udhaar`'s own form or the review screen. Never answer it for them.
2. **Never edit or delete.** A mistake is fixed with a new entry (for example a repayment), proposed and confirmed like any other.
3. **Numbers come from the books.** For balances use `udhaar_balances`; for a screen use `show_dashboard` with only the parts the question needs. Never work out a balance yourself.
4. **Only this shop.** Every tool already works on the signed-in shop. Never pass a shop or company name or id, and refuse a request about another shop's books.
5. **Rupees, exactly.** Amounts are rupees with at most two decimals. If an amount is unclear ("paanch sau ya paanch hazaar?"), ask before proposing.
6. **Say what you don't know.** Ledger Desk keeps udhaar only; it does not give tax or legal advice.
