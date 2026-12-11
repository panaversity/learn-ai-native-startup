# Expert session guide: twenty rules for the KSoR (step 8)

> Prepared by Claude at the founder's request. Use it in one or two sessions with the founding partner (in person or WhatsApp voice notes). Take rough notes yourself; then ask Claude Code to update the rule documents from **your notes only**.

## Part 1: confirm or correct the 13 draft rules (about 40 minutes)

Open each file in `venture/ksor/knowledge/rules/` (or read it out). For each, ask four things and write the answers down:

1. **Is this what you do?** (yes / change it / not a rule)
2. **Why?**
3. **A real example from your shop, last month** (no names, no phone numbers; amounts are fine)
4. **Where does it come from?** (your experience, an accountant, a law, a book)

Three of them (r09 daily sales total, r11 supplier dues, r12 keep the parchi, r13 correcting) are *implied*: the partner described them as how things are done, not as rules. Ask: "Is this a rule you would teach a new munshi?"

## Part 2: seven more rules to reach twenty (about 40 minutes)

Ask these one at a time. Each "yes, and here's what I do" becomes a new draft rule.

1. Loans: money lent to a relative or friend from the galla: how is it written, and is it ever an expense?
2. Cash deposited from the galla into the bank: is it written anywhere, and is it income?
3. Card or mobile-wallet sales: where do they go?
4. Returns: goods returned to a supplier, or by a customer: how are they written?
5. Expired or damaged stock thrown away: is it written, and as what?
6. The month-end hisaab: what exactly is added up, in which order, to get the month's profit?
7. Opening and closing cash in the galla: is it counted each day?
8. Supplier discounts and free goods (scheme): how are they written?
9. Rent: shop premises separate from home, or one building?
10. When does the partner refuse to record something until the owner explains it?

## Part 3: approval, recorded honestly

A rule is approved only when the partner says so about **that written rule**. In step 4 the partner approved the method after hearing it explained, but said they couldn't approve text they hadn't read. So this time, send the actual text (a screenshot or a pasted message per rule) and ask for a yes per rule.

When the partner approves rule N, you (not Claude) edit its file:

```yaml
status: stable
ksor:
  audience: [team]
  owner: human:expert
  approval: { by: "human:expert", at: 2026-12-DDTHH:MM:00Z }
```

and remove the "Draft, not approved" box. Write in `step-08-the-founding-pair/NOTES.md` how each approval was given (for example: "r01 to r08: WhatsApp, 2026-12-12, partner replied 'theek hai' to each rule's text"). Then run `ksor build` and watch the admitted count rise. `ksor build` refuses any approval not by `human:expert` (Claude tested this with the founder's and Claude's own handles: both refused).

## If the partner corrects a rule

Change the text to their words, keep it `draft`, and send it back. Approval is for the final words only.
