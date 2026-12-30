# First price: Ledger Desk

> **Drafted by Claude at the founder's request (10 December 2026).** The step sets the first price from **what interviewees say they spend today, quoted with interview IDs**. There are **no interviews yet** (step 12 not started), so the price below is a *working* price, not the first price. Replace it after step 12. Every number is labelled **measured**, **quoted** or **guessed**; nothing here is measured yet.

## 1. What buyers spend today

| What | Amount | Label | Source |
|---|---|---|---|
| A part-time munshi for a small shop | Rs 5,000-10,000 a month | quoted (second-hand, the founding partner) | Step 1 interview |
| The partner's own stated willingness | Rs 500 to try; Rs 1,000 if it saves time; Rs 2,000 if it takes over most of the munshi's work | quoted (insider: a co-founder, not a buyer) | Step 1 interview |
| What independent grocers spend | **unknown** | | Step 12, questions Q6 and Q7 (`INT-NN.md`) |

## 2. Working price

**Rs 500 a month** (the stop-line price), until step 12. *Not a decision:* the founder sets the first price after reading what interviewees spend (PENDING row in the decision log).

## 3. Contribution I for one typical shop, one month

From `venture/toolkit/cost-model` (`npm run month`), prices read 10 December 2026, Rs 276.32 to the dollar:

| Line | Rs a month | Label |
|---|---|---|
| Model calls (Claude Haiku 5.5, all parts, 211 items) | 27 | prices quoted; volumes and tokens guessed |
| **WhatsApp replies (392 messages at $0.015)** | **1,625** | rate quoted (news report; confirm on Meta's rate card); volume guessed |
| Runtime (Cloudflare, Neon) | 30 | guessed ($0 on the free tiers) |
| Partner's review (30 min at Rs 400/hour) | 200 | guessed |
| **Total cost** | **1,882** | |
| Price | 500 | quoted (insider) |
| **Contribution I** | **−1,382** | |

**At Rs 500 a month, as designed today, each shop loses about Rs 1,400 a month.**

## 4. The line that matters most: WhatsApp messages

Sensitivity (contribution when each assumption is halved and doubled; biggest swing first):

| Assumption | Halved | Doubled | Swing |
|---|---|---|---|
| Items per month (all parts) | −556 | −3,033 | 2,478 |
| WhatsApp replies per item | −569 | −3,006 | 2,437 |
| WhatsApp price per message | −569 | −3,006 | 2,437 |
| Review minutes | −1,282 | −1,582 | 300 |
| Reviewer's hourly cost | −1,282 | −1,582 | 300 |
| Runtime | −1,367 | −1,412 | 45 |
| Tokens per item | −1,368 | −1,409 | 40 |

The model is **not** the biggest bill here; **WhatsApp is**. Since 1 October 2026 Meta charges for service messages (replies inside the 24-hour window) after 1,000 free a month per business number ([Meta's pricing page](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)); a news report puts Pakistan's rate at $0.015 a message ([ProPakistani, 15 Sep 2026](https://propakistani.pk/2026/09/15/meta-charges-pakistan-11x-more-than-india-for-whatsapp-business-messages/)). **Check the rate on Meta's own rate card before trusting it.** (Token cost matters little *on Haiku*; on Opus for every part the model line rises to about Rs 1,080.)

Options the numbers suggest (**the founder decides; nothing is changed in the design**):

| Option | Cost per month | Contribution at Rs 500 | What it changes for the owner |
|---|---|---|---|
| As designed (two replies per entry) | 1,882 | −1,382 | Owner sees each entry right away |
| **One daily summary for the owner's yes**, no reply per entry | 520 | −20 | Owner approves the day's entries once in the evening; slower feedback |
| As designed, price Rs 2,000 | 1,882 | +118 | Priced against the munshi, not the khata app |
| Daily summary, price Rs 1,000 | 520 | +480 | Both changes |

## 5. The question to ask in the next interviews

To test the line that matters: **"Aaj aap ne dukaan ke liye kitne WhatsApp messages bheje aur kitne aaye? Kya aap ek ek entry ki tasdeeq chahenge, ya din ke aakhir mein ek list?"** (How many WhatsApp messages about the shop today? Would you confirm each entry, or one list at the end of the day?) The second half is a preference question, so note it **after the pitch**. Also count, in the partner's shop, how many parchis and entries a real day has (measured, replaces 120 + 60 guessed).

## 6. What would change this

- Step 6's eval: measured tokens per item (moves the model line, small).
- Step 12: real entry volumes and what owners pay today (moves price and items).
- Meta's official rate card for Pakistan (moves the biggest line).
- The founder's choice on confirmations (daily summary or per entry).
