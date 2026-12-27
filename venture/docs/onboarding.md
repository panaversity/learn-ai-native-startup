# Onboarding a pilot company

Drafted with my AI (20 Dec 2026). One path per customer, the same every time. The person doing
each step and the time it took are recorded in the pilot's file (never names in Git).

## 1. Before the first session

- [ ] The contract of success is signed, and the data permission is answered in writing.
- [ ] The sponsor names the people: an owner, a reviewer (their accountant or ours), and any
      viewer.
- [ ] The customer sends a sample export: bank statement, chart of accounts, receipts format.

## 2. Invitation and sign-in

- [ ] Each person gets an invitation to their company (Better Auth organization invite).
- [ ] They sign in, and see only their company.
- [ ] A number is linked for WhatsApp (one-time code from the signed-in account), if they use it.

## 3. Bringing their records in

- [ ] The export is validated as a whole; a malformed file is refused with the row named, and
      nothing is written.
- [ ] It is written through the governed door, once per file hash, with its evidence.
- [ ] The customer checks the opening balance against their own system before we close anything.

## 4. The first job

- [ ] We run the first month's close with them present (or on a call).
- [ ] They see the review screen or the text answer, accept or correct each question, and the
      reviewer approves.
- [ ] We confirm the signed close arrived, and ask two questions: what was confusing, what was
      slower than expected.

## 5. The connector, if they use Claude or ChatGPT

- [ ] They add the connector (OAuth sign-in, or the staging demo key in a demo).
- [ ] They ask one question and open one review by themselves.
- [ ] We tell them what the connector can and cannot do yet.

## 6. Every week after

- [ ] The feedback intake is checked (structured items, no personal details in Git).
- [ ] The founder writes the week's synthesis first (`venture/evidence/pilots/week-NN.md`).
- [ ] The iteration log gets the cycle: heard, changed, measured.

## What we never do during onboarding

- Never load a customer's file straight into the database by hand.
- Never put real customer data in the repository or in a test.
- Never promise a feature outside the slice to win the pilot (it is logged as evidence instead).
