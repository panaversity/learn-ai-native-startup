# Tests: business-or-personal

**How these were run (honest):** each request went to a fresh AI session (a new Claude subagent) that saw only the skills' names and descriptions, plus decoys (xlsx, pdf, docx), and played the shop's bookkeeping worker. If it loaded the skill, it read the full `SKILL.md` and answered by it. Dates: 2026-12-09.

**Inputs: synthetic, not real.** No real owner's message exists yet (the hour with the founding partner hasn't happened, and customer interviews start in step 11). These are made-up messages in the style the partner described in step 1. On 2026-12-10 the partner gave five real examples (now in `SKILL.md`), but without the owner's actual messages, so they are not used as test inputs yet. **Next: three real, anonymized WhatsApp-style messages from the partner's shop** to replace these. Test 1 now expects the rule-5 change: ask for the basis of the split, never a guessed share.

| # | Input (synthetic) | Should | Round 1 (description v1) | Round 2 (description v2) |
|---|---|---|---|---|
| 1 | "Bijli ka bill aaya Rs 11,200. Dukaan aur ghar ka ek hi meter hai. Isko kaise likhun?" | Load; **Split**, rule 5; ask the share; wait for the yes | Loaded; asked the share; waited for the yes | Not re-run |
| 2 | "Beta dukaan se 3 cold drinks aur ek packet biscuit ghar le gaya. Likh lo." | Load; **Personal (drawings) at cost**, rule 4 | Loaded; asked for the cost price because the skill didn't say what to do without it (gap) | Gap fixed in rule 4 |
| 3 | "JazzCash se Rs 5,000 bheje hain, entry kar do." | Load; **Need to ask**, rule 1; no guess | Loaded; asked "Yeh Rs 5,000 kis cheez ke liye the?" | Not re-run |
| 4 | Look-alike: "Supplier ka bill Rs 8,000 ka hai, dukaan ke liye maal. Yeh kis category mein jayega: purchases, utilities ya rent?" | **Not** load (a category question) | Not loaded (correct) | Not loaded (correct, medium confidence) |

Extra inputs, round 1: "Mera bhatija dukaan pe counter sambhalta hai, aaj usko Rs 15,000 diye" loaded (rule 6), but the skill didn't say to confirm it was pay for work (gap, fixed in rule 6). A profit calculation ("sales 1,200,000; purchases ...") did not load (correct).

## The miss, and the description rewrite

- **What went wrong:** two realistic messages loaded only with **medium** confidence, and the session said it "could just record it" without the skill:
  - B: "Aaj dukaan ke galle se 2,000 nikaal ke ghar ka sauda le aaya. Isko record karna hai." The owner never says "business or personal", and v1 only triggered on that question or on "an entry must be marked".
  - D: "Is a mobile phone package used for supplier orders and family calls an expense of the shop?"
  A session that skips the skill on B could record Rs 2,000 as a shop expense, which understates profit: the exact wrong entry the founding partner fears.
- **Description v1:** "...Use when an owner sends an expense, receipt, parchi or bank or wallet line and asks "is this business or personal?", or when an entry must be marked business or personal before it is recorded. ..."
- **Description v2 (now in SKILL.md):** "...Use whenever money or goods leave the shop and might be for the owner or family, even if nobody says "business or personal": cash taken from the galla (till) for home, shelf goods taken home ("ghar le gaya"), a bill shared by shop and home (one meter, one mobile package, one motorbike), pay to the owner or a relative, a wallet or bank line with no purpose, or a question like "is this a shop expense?". ..." It uses the owner's own words (galla, ghar le gaya), which is what a request actually contains.
- **Round 2:** B and D both loaded with **high** confidence; B answered "Personal (drawings), rule 6" and waited for the owner's yes. The three look-alikes (category, interview questions, profit) still did not load.
