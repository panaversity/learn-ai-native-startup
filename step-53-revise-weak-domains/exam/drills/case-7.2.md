# Case drill: 7.2 Unit Economics

> Written by the co-founder (Claude) on 20 Dec 2026, as a draft. This startup is made up. Write your diagnosis below **before** you open `answers/case-7.2-answer.md`. Do the calculation by hand.

**ChairTime** is an AI worker that fills cancelled appointment slots for dental clinics by messaging patients on the waiting list. Its founder tells an investor: "Payback is 5 months: we spend USD 600 to win a clinic and it pays us USD 120 a month."

Exhibit: one clinic, one month (the founder's own sheet)

| Line | USD a month |
| --- | --- |
| Price paid by the clinic | 120 |
| Model calls and runtime | 8 |
| Founder's review of flagged messages: 1.5 hours at USD 30 an hour | 45 |
| Failures: wrong patient messaged, refunds and rework (average) | 7 |
| Cost to win one clinic (CAC), once | 600 |

One more fact: model prices went up 10% this month.

**What is wrong, and what should the founder do?** Show the right payback.

## My diagnosis and calculation (written before I opened the answer)


Founder ne payback calculate karte waqt sirf USD 120 monthly revenue use kiya. Usne clinic ko serve karne ke tamam costs include nahi kiye.

**Monthly costs:**
- Model calls and runtime: $8
- Founder's review: 1.5 × $30 = $45
- Failures: $7

Total monthly cost = $8 + $45 + $7 = **$60**

Monthly contribution = $120 − $60 = **$60**

CAC = **$600**

Payback = $600 ÷ $60 = **10 months**

Founder ka 5 months ka claim ghalat hai. Sahi original payback 10 months hai.

Model prices mein 10% increase ke baad model cost $8.80 ho jayegi.

Updated monthly cost = $8.80 + $45 + $7 = **$60.80**

Updated contribution = $120 − $60.80 = **$59.20**

Updated payback = $600 ÷ $59.20 = **10.14 months**.

Maine seekha ke unit economics mein revenue ke saath review time, failure costs aur changing model prices bhi include karne chahiye.

## After opening the answer

## After opening the answer

- **What I got right:** Maine revenue mein se model cost, founder ka review time aur failure cost minus kiye. Contribution $60 nikali aur CAC ko contribution se divide karke 10 months ka payback sahi calculate kiya.

- **What I missed:** Maine model prices ke 10% increase ko zyada importance di. Asal mein $8 par sirf $0.80 ka farq parta hai. Sab se bari cost founder ka apna review time hai, jo $45 hai. Isay kam karna payback improve karne ka main tareeqa hai. Mujhe yeh bhi clearly batana chahiye tha ke kaun se numbers measured hain aur kaun se estimated.

- **Did I fall for the harmless detail?** Haan. Main 10% model-price increase par focus kar gayi, jabke iska financial impact bohat chhota tha. Asal issue founder ke review time aur failure costs ko include karna tha.

### What I learned

Payback revenue se nahi, monthly contribution se calculate hota hai. Founder ka apna waqt bhi cost hai aur failures ka kharcha bhi unit economics mein include karna zaroori hai.

### Source
Step 36: Contribution I and II, founder ke time aur failure cost ko include karna.

Step 49: Payback calculation.

Objective: 7.2
