# Co-founder interview (README prompt 5), 2026-12-09

Founder's answers, kept in their own words.

**Source of Q1 and the biggest-pain answer:** told first-hand by the founding partner, who runs a shop himself. **1 source, insider**: real first-hand experience, but not independent customer evidence, because a co-founder wants Ledger Desk to work. Independent evidence comes from structured interviews with other owners in steps 11 and 12.

## Q1. How do kiryana owners you know keep their hisaab today, and what goes wrong?

- Daily sales: one register, total rupees of sales for the day.
- Purchases: entries for stock that comes from suppliers.
- Udhaar: a separate copy of what each customer owes.
- Expenses: electricity, rent, labour and other costs.
- Stock: a guess at what is on the shelf; no proper record of each item.

What goes wrong: entries get forgotten; an udhaar entry is missed and then there is an argument with the customer; they don't know their real profit; expiring stock gets overlooked; what is owed to suppliers gets tangled; at month end they sit with the register and can't tell where the money went.

## Q (biggest pain)

"Din bhar dukaan sambhalo, customers dekho, maal becho, suppliers ko deal karo. Phir raat ko baith kar hisaab likhne ka dil hi nahi karta." (Same first-hand source.)

Co-founder pushback: if the pain is effort at the end of a long day, then sending a photo and a line on WhatsApp is still effort. Ledger Desk must be less work than the register, not just digital. Test in step 12: would an owner send an entry within a minute of the sale or purchase, during trade hours?

## Q3. Who has this problem? (founding partner's own shop, first-hand)

- Daily sales: roughly Rs 30,000 to 50,000.
- Staff: 2 employees, one on the counter, one stocking shelves.
- Suppliers: about 8 to 10 regular (milk, cold drinks, grocery items).
- Customers: regular neighbourhood customers; some pay cash, some take udhaar.
- WhatsApp: the owner uses it himself, and already orders from suppliers and talks to customers on it. His son is better with mobile and computer and helps with Excel or online work.
- Is it only his shop? He says other small shop owners he knows have the same problems; in a small shop the owner does everything, in a medium shop there is staff but the hisaab still stays with the owner.

Co-founder notes:
- "Other owners have the same problems" is second-hand: it is what one owner says about others. Steps 11 and 12 check it directly.
- At Rs 30-50k a day, monthly sales are roughly Rs 0.9 to 1.5 million. Margins in kiryana are thin, so the fee must be small next to that. (Rough arithmetic, not a verified figure; step 13 prices it properly.)
- Promising: the owner already uses WhatsApp for business with suppliers, so Ledger Desk would fit a habit he already has. The son is a possible second user, or the one who sets it up.

## Q4. Who pays for hisaab today, and why would anyone pay Ledger Desk? (founding partner, first-hand)

- His shop: his son helps with entries on computer/Excel (no separate cost); occasionally he consults an accountant for tax or difficult accounts; no regular munshi.
- Owners he knows: some keep a part-time munshi, some have their sons write the hisaab, some write everything in the register themselves.
- Part-time munshi for a small shop: about Rs 5,000 to 10,000 a month (varies by work and area). In return the munshi records daily sales and expenses, the udhaar record, supplier dues, and makes the monthly hisaab.
- "If your software only replaces the register with mobile entry, why would I pay?" He would consider paying if it: (1) understands his WhatsApp message and makes the entry; (2) keeps udhaar and supplier accounts separate; (3) tells him which customer owes how much; (4) alerts on stock and expiry; (5) explains real profit at month end; (6) lets him correct a wrong entry.
- Stated willingness (his words: hypothetical, no promise to pay): Rs 500/month to try easily; Rs 1,000 if it really saves time and keeps the hisaab right; Rs 2,000 only if it takes over most of the munshi's work.
- "Dukaandar software nahi khareedta, apni pareshani ka hal khareedta hai."

Co-founder notes:
- The strongest fact here is the munshi at Rs 5-10k/month: that is what owners already pay for this job, so it is the alternative Ledger Desk competes with. (Second-hand figure; check in step 12.)
- Stated willingness from a co-founder is the weakest kind of pricing evidence. Step 13 tests price with owners who have no stake.
- His six "would pay if" items are a scope trap. Items 1, 2, 3, 5 and 6 are bookkeeping. Item 4 (stock and expiry) is inventory management, a different product that needs item-level stock data shops don't have today. Candidate for "not in the MVP"; decide in step 17.

## Q5. Why you? Why would a grocer trust you, and what do you have that a big khata/POS app doesn't? (founder)

- Founder's answer: offer a free 3-month tier first; if the owner likes it, move to paid.

Co-founder notes:
- A free trial lowers the price risk; it does not answer trust (handing over money and udhaar records) or why us rather than an existing khata/POS app.
- Three months free is long: it risks anchoring the owner at "free". Options for step 13: a shorter trial, or a small paid pilot. Decide there.
- Still open: the trust and "why us" answer (follow-up asked).

### Q5b. Why Ledger Desk rather than an existing khata app? (founding partner, first-hand)

- He wants Ledger Desk to save him from the daily register-and-Excel routine.
- He won't fully trust software at first: "run it free for a month and show me". If the hisaab is right, the udhaar record is correct and it saves time, he may be ready to pay monthly.
- His Rs 500-1,000 figure is his own view, not that of all shop owners.
- Advice: test it in his shop first; if he sees the benefit, he can tell 2-3 kiryana owners he knows.

Co-founder notes:
- The implied "why us" is trust through proof plus a peer's word: an owner believes another owner who has seen it work. That is a distribution idea worth testing, not yet an answer to "why not a free khata app".
- A pilot in the partner's own shop is a good first test of the product, but it is not a customer: the first real customer must be an owner with no stake in Ledger Desk.
- Trial length: the partner now suggests one month free, not three. Decide in step 13.

## Q6. Do supplier deliveries come with a parchi or bill? (founding partner, first-hand)

- Usually yes.
- Flour, rice, daal, ghee: mostly a printed bill; some suppliers write it by hand.
- Cold drinks and milk: a daily bill or delivery slip.
- Language: mostly English, some Urdu.
- Payment: some suppliers paid cash on the spot, some settled weekly or monthly.
- Problem: the parchis must be kept safe; sometimes they get lost, and then matching accounts with the supplier is hard.

Co-founder notes:
- Good news for the core flow: there is usually a paper to photograph.
- Lost parchis are a second pain Ledger Desk solves almost for free: the WhatsApp photo is the archive.
- Supplier credit (weekly/monthly settlement) means Ledger Desk must track payables per supplier, not just expenses.
- Unknown: how well an AI reads handwritten and Urdu parchis. Later (step 6), collect real sample photos from the partner's shop, with names and numbers blurred, to measure it.

## Q7. What scares you most? (founding partner's words)

- "Mujhe sab se zyada dar AI ki ghalat entry ka hai. Agar AI ne hisaab galat kiya aur mera paisa ya munafa galat dikhaya, to mera bharosa khatam ho jayega."

Co-founder notes:
- This is the right fear, and the academy's rails already point at the answer: no entry is posted without the owner's approval, and never twice. Ledger Desk reads the parchi, shows the owner what it understood ("Rs 4,500 to the milk supplier, on credit: correct?"), and posts only after a yes. Every answer shows the entries behind it, so a wrong one can be found and corrected (his item 6 in Q4).
- Trust is lost on the first wrong profit figure, so accuracy needs to be measured before any owner sees it (step 6 golden set; step 25).

## Q8. What would make you stop or switch to dress sellers?

**Decided (Claude's suggestion, accepted by the founder):** "If fewer than 3 of 5 independent grocers (not the founding partner) say they would send entries on WhatsApp, or not one would pay Rs 500 a month after a one-month free trial, I switch to dress sellers or rethink."

The founder adds that the founding partner said grocers need this and would pay after 1 to 2 months free, and that the real decision will come only after they use the tool. Recorded as the partner's view (insider, second-hand about other grocers), not customer evidence.

## Q9. Time in the busy season (founder)

- In Ramzan, Eid and wedding season, the founding partner (the shop owner) has less time.

Co-founder notes:
- The domain expert is least available exactly when shops are busiest, which is also when interviews and pilot feedback are hardest to get. Plan interviews and rule reviews (step 8) outside those weeks, and agree a minimum for busy weeks in the step 8 partnership agreement.

## Q10. The qualified accountant (founder)

- If the pharmaceutical-company contact doesn't lead to an accountant by step 8, the founder will search for another.

Co-founder notes:
- Academy rail: no accounting rule reaches a customer until a qualified professional (CA, ACCA or ICMA) signs it. Without a signer the product can still be built and tested on synthetic data, but no rule goes live.
- Start a second route now rather than at step 8 (e.g. an ICMA or ACCA member through a professional body or a university contact), so one "no" doesn't stall the venture.

## Summary (five lines)

1. The problem is real in at least one shop, first-hand: a register, a separate udhaar copy, lost parchis, and no idea of real profit at month end.
2. The job is already paid for: some owners pay a part-time munshi Rs 5-10k a month (second-hand figure).
3. WhatsApp fits: the owner already orders from suppliers on it, and most deliveries come with a parchi to photograph.
4. Trust is the product: no entry is posted without the owner's yes, and every answer shows its entries.
5. The path in is proof in the partner's shop, then 2-3 owners he refers, after a short free trial.

## Three biggest unknowns

1. Do independent grocers (not the partner) have the same pain, and will they send entries on WhatsApp during trade hours?
2. Will anyone with no stake pay, and how much? (Partner's Rs 500-2,000 is his own view.)
3. Can the AI read handwritten and Urdu parchis accurately enough that the owner trusts the numbers?
