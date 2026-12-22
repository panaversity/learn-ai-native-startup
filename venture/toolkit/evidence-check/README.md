# evidence-check (steps 11 to 15)

Checks `venture/evidence/` before every commit that touches interviews:

1. **Personal details:** flags anything that looks like a Pakistani mobile number, a CNIC, an email or a street address in `interviews/INT-*.md` or `discovery-tracker.csv`. A pattern check can't catch everything (names, shop names): you still read every file.
2. **Tracker matches files:** every "done" row has an `INT-NN.md`, and every file has a "done" row.
3. **The stop line**, counted over independent owners only, from the fields you filled in: "fewer than 3 of 5 would send entries on WhatsApp, or none would pay Rs 500 a month after a one-month free trial". It counts; it never fills anything in, and stated answers are labelled as weaker than a letter of intent or a payment.

```powershell
cd venture\toolkit\evidence-check
npm install
npm test          # uses SYNTHETIC fixtures only
npm run check     # checks your real venture\evidence folder
```
