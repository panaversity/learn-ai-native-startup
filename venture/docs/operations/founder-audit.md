# Founder audit (step 42)

**Started 17 Dec 2026; ends 18 Dec (2 days).** Shortened by the founder from 30 Dec to 19 Dec (17 Dec, 16:33 UTC), then to 18 Dec ("founder audit bhi 18 ka kardain", 17 Dec, 19:16 UTC). The step asks for two weeks; see the decision log. The task lines for 17 Dec were listed by the co-founder from what she reported that day; **the minutes are hers** (given 17 Dec, 14:50 UTC; the load test first given as 10, corrected by her to about 190 after the co-founder asked). The co-founder can't write it in advance. Log each task as it happens; sort it at the end (18 Dec).

| Date | Task (what I handled) | Minutes | Automate / delegate / founder-only | What I will do about it |
| --- | --- | --- | --- | --- |
| 17 Dec | Tested the connector in Claude and ChatGPT, saved the screenshots | 10 | *proposed:* automate | connector eval across clients runs in CI (`npm run connector-eval`); screenshots only at release |
| 17 Dec | Production deploys (morning, and after the fixes) and /status checks | 5 | founder-only (rail) | keep; /status check could be scheduled |
| 17 Dec | Load test: 3 runs on staging, with the tail log | about 190 | automate (her yes, 17 Dec 19:20 UTC: "load test haan") | one scripted run before each release; most of the 190 minutes was a one-off fix |
| 17 Dec | Second AI code review with ChatGPT, and reading the co-founder's verdict | 5 | founder-only | the method asks the founder to run it |
| 17 Dec | Recorded Defence 5 | 5 | founder-only | |
| 17 Dec | Collected and reported the day's pilot entries (16 from 5 shops) | 15 | founder-only for now (her "entries na": not delegated to the partner) | automate later through the WhatsApp channel (step 20) once the real number is approved by Meta |
| 17 Dec | Sent the referral message to the pilot owners (experiment 01) | 2 | founder-only (rail: a message to a real person) | follow-ups automated after her approval of each batch |
| 18 Dec | Sent the 13 rules to the partner and collected a yes on each (r01 to r13) | 30 | delegate (her label); her clarification, 19 Dec: "rules ka text bhejne ka kaam delegate hoga aur haan mai khud lungi" | approval lines and `ksor build` by her |
| 18 Dec | Runbook drill: the partner followed the runbook on a fake "entry recorded twice" | 15 (hers; the partner's 5 on top) | founder-only (her label) | runbook row 6 drafted from what the drill found |
| 18 Dec | Replied to new shops from the referral experiments, one demo | 20 | delegate (her label) | a saved reply and a demo video could cut the minutes |
| 18 Dec | Collected the day's pilot entries | 10 | automate (her label) | as 17 Dec |
| 18 Dec | Recorded Defence 6 | 10 | founder-only (her label) | |

> 18 Dec tasks listed by the co-founder from what she reported; minutes and labels are hers (19 Dec 2026), 85 minutes in all. Co-founder's note on "delegate" for the rules: someone else may carry the messages, but the yes itself stays the partner's own (a rail); and the new shops' replies are delegated to a person, never sent by the AI on her behalf. Mock B (115 minutes) was exam preparation, not company work, so it isn't counted here.

> The sorting column for 17 Dec is the **co-founder's proposal**, marked *proposed* where it isn't a rail; she confirms or changes each.

Things already automated, to name in the audit if they really stop costing her time: the night list, the morning reminder, the weekly brief, outreach follow-ups (after her approval), the access review, retention.

Things that stay founder-only by rail: deploys, approving outreach batches, any message to a real person, rule sign-off with the accountant.
