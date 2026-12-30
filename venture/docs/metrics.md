# Metrics and targets (step 25)

> **Targets set 13 December 2026, before any live pilot entry.** The founder accepted the co-founder's suggested targets for the 5-day pilot ("theek hai"). The idea gate's floor still stands: fewer than 2 of 5 owners sending entries means going back to step 12.

## Targets for the 5-day pilot (11 to 15 Dec 2026; live entries count from 14 Dec)

| Measure | Target |
| --- | --- |
| Activation | at least **3 of 5** shops send **3 or more** entries themselves on 14 and 15 Dec |
| Trust in the work | at least **90%** of entries confirmed on the first "haan" |
| Revenue | at least **1** shop says **in writing** that it will pay after the pilot |
| Referral | at least **1** owner introduces another shop without being asked |
| Day 7 and Day 30 retention | measured after the pilot, as it continues |

## Definitions

| Measure | Definition | Target | What a false positive would look like |
| --- | --- | --- | --- |
| **Activation** | a shop that sends entries itself, confirmed with "haan" (5-day pilot: 3 or more on 14 and 15 Dec) | see above | the founder or partner sends the entries for the owner, or one test burst on day 1 and nothing after |
| **Day 7 retention** | a shop that confirms at least one entry in days 7 to 13 | see above | entries arrive only after the founder reminds them every day |
| **Day 30 retention** | a shop that confirms at least one entry in days 28 to 34, and confirms the month's close | see above | the close is confirmed but there were no new entries all month |
| **Revenue** | a shop that pays (or signs a written commitment to pay) after the free month | see above | "I'll pay later", or a friend or relative paying to help |
| **Referral** | an owner who introduces another shop owner without being asked | see above | an introduction the founder asked for, or one from the partner |
| **Trust in the work** | share of entries confirmed on the first "haan" (no "nahi", no correction) | see above | owners say "haan" without reading (the partner checks a sample against the register) |

**Where the numbers come from:** `usage_events` (migration 009, one row per job, with a correlation id) and the weekly report (`npm run report`). The made-up baseline is in step 25's NOTES and is **not** evidence; the real numbers start in step 26.

**Imported records (the founder's "11a", 13 Dec 2026):** earlier months' records (e.g. November) may be loaded as opening balances and to check accuracy, labelled "imported", and only with the owner's permission. They never count toward activation, retention or any gate number: those count only live entries the owner sent and confirmed.

**Pilot length (the founder's decision, 13 Dec 2026): 5 days**, continuing after the academy project. With 5 days, Day 7 and Day 30 retention **cannot be measured inside the pilot**; they are measured as the pilot continues. The idea gate's reversal test ("fewer than 2 of 5 owners send entries in week 1") still applies, over the 5 days.

**Pilot dates (the founder's "A1", 13 Dec 2026): Friday 11 to Tuesday 15 December 2026.** Records from 11 December until an owner starts sending entries live are **imported** (her 11a). Only entries an owner sends live, from 14 December, count as pilot use.

**The pilot continues (the founder's "61", 14 Dec 2026):** the pilot keeps running past 15 Dec, and she adds each day's record. The step 27 verdict is written on the days logged so far, names the dates it covers, and is updated as days are added. The targets above stay as written on 13 Dec.
