# Step 22: Your first MCP App (notes)

**Done when:** "maine ek screen banayi jahan owner intezar wali entries dekh kar Haan ya Nahi daba sake, aur Haan par dobara poocha jata hai."
*(founder, 13 Dec 2026; the co-founder's suggested line, which she accepted: "19 theek, 20 theek, 21 theek")*

> Built 13 December 2026 by the co-founder, on made-up companies only. Not deployed.

## What is built

- **The udhaar review screen**, an MCP App: `venture/product/src/screens/review/` holds the view and the app code.
  - It is bundled by `npm run build:screens` into one self-contained HTML file (`src/screens/review.generated.ts`) and served as `ui://ledger-desk/udhaar-review.html`.
  - It uses only the standard MCP Apps API (`@modelcontextprotocol/ext-apps` 2.0.4), with no client-specific calls.
  - It is plain TypeScript, not React. React is the step's suggested default: this is a co-founder choice for a smaller screen, and it is on the founder's question list.
- **Tools:** `udhaar_review`, which the model sees, shows the screen and also returns a complete text answer. `answer_udhaar_from_screen` is visible to the screen only.
  - Both go through the tenant module, the role table and the door, like every other call.
- **Tests:** `test/screens/review.test.ts` has 8 tests, in a simulated browser (happy-dom):
  - the text answer is complete;
  - the owner's click posts, and staff calling the hidden tool directly are refused;
  - A can't load or answer B's data;
  - results stay within budget with 120 entries;
  - the screen is one file with nothing from the network;
  - a half-finished review resumes in another client, and another company sees nothing;
  - a name holding HTML or script is shown as text and never runs;
  - the screen works by keyboard, with labels, visible focus and a phone-width layout.
  - All tests: 145 pass, with 18 live Neon tests skipped here.
- **Why no Durable Object for the half-finished review:** each Haan or Nahi is saved the moment it is pressed. The entries still waiting are the company's own records (in Neon, under row-level security), so any client of the same person picks up where they left off, and another company can't reach them.
- **Size:** the screen is 421 KB. Most of it is the official MCP Apps library and its validator; the co-founder removed zod's 40 non-English error-message languages, which saved 246 KB.

## Pending (needs the founder)

- Her own sketch in `docs/screens.md`, and her decisions on React and the payload budget.
- The talk-through.
- A staging deploy (her yes) with OAuth (step 21), then `claude.png`, `chatgpt.png` and `text.png`.

## Decisions

- **13 Dec 2026:** plain TypeScript (not React) and the payload budget kept, on her "theek hai" (the co-founder's suggestion, which she accepted).

## Reflection

*(founder, 13 Dec 2026, in her own words)*

- What I learned: "confirm karne k lye"
- What was hard and how I got past it: "is se seekha k dobara check to kese dekha jai"
- What I will learn next on my own: "aage k steps me hum charts wagera k sath karainge data ke lye..."

*(Recorded word for word, 13 Dec 2026. Her "next" line picks from the ideas the co-founder offered. Her answer to the "hard" question names what she learned rather than a difficulty, and is recorded as she gave it.)*

## Practice questions

**Score: 8 of 10.** Wrong: Q2 (Domain 4), Q3 (Domain 5). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


*(Answered by me without AI, before opening the answers.)*

- Date:
- Score: __ / 10
- Domains of the ones I missed:
