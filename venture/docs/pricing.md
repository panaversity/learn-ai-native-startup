# Pricing (step 37)

> The founder's choices, 16 Dec 2026 (decision log): one plan, Rs 500 a month ("7.a"); 7 days' grace, then read-only ("8.b"); paid through JazzCash or Easypaisa ("6"). Code: `src/billing/billing.ts`, tests `test/billing/`.

| Plan | Price | What's included | Limits | What happens at the limit |
| --- | --- | --- | --- | --- |
| Monthly | **Rs 500 a month** | udhaar entries by WhatsApp with the "sahi hai?" check, the 12:30 night list, balances, CSV export | the daily fair-use cap already in the product (`DAILY_TOKEN_CAP_PER_SHOP`) | the day's new entries wait until the next morning; nothing is lost |

**Why Rs 500:** one pilot shop paid it on 16 Dec 2026, and all five signed conditional agreements at Rs 500 (`contract-of-success.md`). **Honest:** `unit-economics.md` shows Rs 500 is below the price floor once the founder's own time is counted (Rs 2,000 for a 50% margin). The price is a pilot price, chosen to learn whether shops keep paying, not one that covers her time yet.

**Not paid:** for 7 days after the paid month ends, everything works. After that, the shop can still see its balances, read the night list, download its CSV and answer entries that were already waiting, but **can't add new entries** until it pays. Pilot shops with no billing account are not charged.

**Disputes:** a shop that says an entry was wrong opens a dispute; if upheld, it gets a credit of one day's price (Rs 16.66) and the entry is marked rejected, so it never counts.
