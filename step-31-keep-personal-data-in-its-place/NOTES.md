# Step 31 notes

**Done when** (written by the founder, 15 Dec 2026, her words; she changed "227 tests pass ho jai" to "saare tests pass hon" on the co-founder's suggestion): "kaam ho jab tk AI tak customer ka phone number, CNIC aur email nahi pahunchte. List mein maujood naam bhi chhupa diye jaate hain, aur owner ko asli naam wapas dikhte hain. Agar list parhi na ja sake to AI ko kuch bheja hi nahi jata. saare tests pass hon. NOTES mein do kamzoriyan imaandari se likhi hain: filter ka koi naapa hua score nahi hai, aur naye customer ka pehla naam bina chhupe jata hai."

> **Status (15 Dec 2026): started before the MVP verdict at the founder's request.** Route (c), her decision after the co-founder argued against it ("c free rehne ke liye yeh khatra qubool ha"): no Privacy Filter container (Containers need the Workers Paid plan).

## What was built

- `venture/product/docs/personal-data-flows.md`: the 11 flows, with the model-call flow now masked. The other rows' actions are hers to write.
- `src/privacy/privacy.ts`: fixed formats removed; known customer names swapped for placeholders and restored; fails closed.
- Wired into the worker (`src/pi/udhaar-worker.ts`, `src/worker/index.ts`): the owner's message, tool results and the model's tool arguments.
- Tests written first and seen failing ("Cannot find module"), then 6 of 6. One fix on the way: CNIC-shaped ids were being caught as card numbers, so the order of the rules changed.
- A canary test: a planted name and phone number never appear in anything the model is sent. Without the privacy option, the same test fails (checked).
- `venture/toolkit/privacy-check.mjs`: lists personal-looking lines in staged files before a commit.

## Not done, and why (her route)

- **No measured filter.** There is no precision or recall on 100 texts, because route (c) has no model to measure. A grader will ask about this, so Defence 5 should state it.
- **The accepted limit:** a new customer's first mention, or a misspelling, reaches the model unmasked.
- Names in log lines: logs carry no message text (checked), so there is nothing to mask there.

## Reflection (founder, 17 Dec 2026, her words)

- **What I learned:** Mujhe samajh aaya ke customers ka personal data AI tak nahi jana chahiye. Phone number, CNIC aur email jaisi information private rehni chahiye, is liye data filter karna zaroori hai.
- **What was hard, and how I got past it:** Mere liye free rehne aur complete privacy protection ke darmiyan choice karna mushkil tha. Paid container afford na karne ki wajah se main ne free option choose kiya aur us ka risk accept kiya. Mujhe pata hai ke naye ya ghalat spelling wale customer names kabhi filter se miss ho sakte hain.
- **What I will learn next on my own:** Main aage seekhna chahti hoon ke privacy filter kitna accurate hai, kitni personal information sahi pakarta hai aur kitni miss kar deta hai, taake is risk ko kam kiya ja sake.
