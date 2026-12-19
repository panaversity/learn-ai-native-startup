# The First Reference Worker (step 49): draft, 16 Dec 2026

> Drafted by the co-founder from the code as built (Part IV, section 37.9). States plainly what it can and can't do **yet**.

**What it is:** the udhaar worker for one kiryana shop, assembled from Ledger Desk's own platform: the WhatsApp channel (step 20), the Pi Durable worker (18), the governed door to the books (DSoR, 18 and 45), the case file (SSoR, 19), the shop's approved rules and skills (KSoR, 39), learning with a gate (43 and 44), and the tenant walls (30).

| It can (built and tested) | It can't yet |
| --- | --- |
| Read an udhaar or repayment message and propose the entry | Post without the owner's "haan" (by design: never) |
| Ask one question when unsure (udhaar given or money back) | Read a parchi photo reliably (receipts stored, reading not measured) |
| Send the night list of who owes what | Run offline |
| Answer "kis par kitna udhaar hai" from the books, with entries behind it | Give tax or accounting advice (never; no accountant has signed the rules) |
| Export CSV; post to QuickBooks through the same door (tests against a fake) | Prove the QuickBooks mapping on a real sandbox (`npm run qbo-sandbox` not run) |
| Learn a shop's name aliases after 2 confirmations, released on a canary | Show a measured learning result (no dream run yet) |

**Measured so far:** 23 of 30 entries confirmed on the first "haan" in the hand-run pilot (77%, `pmf-verdict.md`). The worker itself has **not yet served a real shop** end to end; the pilot ran by hand.
