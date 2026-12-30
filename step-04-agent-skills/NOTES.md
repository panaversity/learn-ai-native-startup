# Step 4: Agent Skills

**Done when:** `venture/skills/` holds `interview-debrief` and `business-or-personal`, each with a `SKILL.md` and a `TESTS.md` (three inputs, one look-alike, one miss or misuse fixed and re-tested); both are copied to `.claude/skills/` and `.agents/skills/`; and my founding partner has checked every rule of `business-or-personal`, with his approval recorded here.

## What I did

- **Founder skill** `venture/skills/interview-debrief/` (48 lines): turns one interview's anonymized notes into Source, Confirmed, Challenged, Surprised and Ask next time; every point with a short quote and the question that drew it out, never invented; insider, second-hand and "stated, not shown" marked; refuses to work on notes with personal details. The description says when to use it and three cases when not (planning questions, comparing many interviews, summarizing other documents).
- **Expert skill** `venture/skills/business-or-personal/`: seven rules in order (ask before guessing; shop costs; household costs; shelf goods taken home at cost; shared bills split by a fixed share; owner's pay is drawings; loans and udhaar are neither), five worked examples, a source for each rule. **Status: draft.** Claude drafted it before my talk with my partner; after it, what he confirmed is marked [PARTNER] and what is still Claude's is marked [INFERRED].
- **Expert conversation:** 10 December 2026 on WhatsApp, using `expert-hour-guide.md` (README prompts 3 and 6). See Expert approval below. After it, Claude updated the skill: rules 1, 2, 3, 4 and 6 now quote him, rule 5 changed to a calculation instead of an estimate, and his five real examples replaced the made-up ones.
- **Tests** (`TESTS.md` in each skill): 9 requests in round 1, 5 harder ones, then 6 again in round 2, each in a fresh AI session that saw only the skill descriptions. Honest limits: the sessions were Claude subagents run by my co-founder in the cloud, not Claude Code on my laptop; `business-or-personal`'s inputs are synthetic until the partner gives real ones.
- **Misses found and fixed:**
  - `business-or-personal` (description): cash taken from the galla for home loaded only with medium confidence, because v1 waited for the words "business or personal". Rewrote the description in the owner's own words; round 2 loaded with high confidence, look-alikes still not loaded.
  - `interview-debrief` (body): it loaded every time, but skipped "which belief was tested". Now it must write "Belief tested: ..." at the top.
  - Two gaps in rules 4 and 6 (unknown cost price; is a relative's pay really for work) fixed by asking the owner.
- Copied both skills to `.claude/skills/` and `.agents/skills/`.

## Expert approval

**Method approved, rule text not yet read by him.** On 10 December 2026 I talked with my founding partner on WhatsApp. I explained the seven rules to him verbally; he did not see the written text, so he said he can't approve the text itself. His answers to the guide's questions are summarized in the skill (marked [PARTNER]).

| Rule (as I explained it) | His verdict |
| --- | --- |
| Keep personal and business expenses separate (rules 2, 3) | Approved |
| Goods taken home are recorded at purchase rate (rule 4) | Approved |
| Shared bills split by estimate (rule 5) | **Changed:** a proper calculation is needed, not an estimate |
| Staff salary recorded separately (rule 6) | Approved |
| Hard tax and accounting decisions | Accountant decides |
| Ask first, loans and udhaar (rules 1, 7) | Not discussed as rules; he checks the bill or parchi first and asks when it's unclear |

His words: he approves the method from his experience, and the final accounting rules must be checked by a qualified accountant. Where he learned them: his 16 years' experience and an accountant. His five examples from last month replaced Claude's made-up ones.

Still to do: show him the written `SKILL.md` and get a yes on the text; agree what "proper calculation" means for a shared bill; real examples for rules 1, 5, 6 and 7; a qualified accountant (CA, ACCA or ICMA) signs before any customer relies on it.

### The partner's yes on the written text (WhatsApp, 11 December 2026, pasted by the founder, word for word)

> 1. Haan.
> 2. Haan. Bas itna add karein ke bari repair (naya fridge, shutter) kharcha nahi, asset hai. Is ke liye accountant se poochein.
> 3. Haan.
> 4. Haan. Purchase rate par hi likhna sahi hai.
> 5. Haan. Sub-meter ho to wohi sab se achha hai. Na ho to load ka hisaab lagayein: dukaan ke fridge, freezer aur lights ke watt × ghante, aur baaki ghar ka. Mobile ka hisaab use ke hisaab se aur bike ka km ke hisaab se. Ek dafa owner ke saath percentage tay karein aur likh lein.
> 6. Haan. Rishtedaar ke liye ek shart add karein: tankhwah tab hi likhein jab tay amount aur regular payment ho.
> 7. Haan. Rishtedaar ka qarz customer ke udhaar (1100) se alag khaate mein rakhein, kyunki woh sale se nahi aaya.
>
> (a) Ek hi meter ka bijli bill 12,000. Fridge aur lights ke hisaab se 70% dukaan (8,400) aur 30% ghar (3,600, drawings).
> (b) "IBFT 6,500" jis ke saath koi naam nahi. Supplier ko gaya
> (c) Bhatija rozana dukaan par baithta hai aur har mahine 15,000 milte hain. Yeh tankhwah hai.
> (d) Saale ko 20,000 qarz diya. Yeh "qarz diya" wale khaate mein jayega, kharche mein nahi.

Applied to `SKILL.md` as **[PARTNER 11 Dec]**. Still a draft: the accountant must sign it, and must say how a big repair (an asset) and a loan given are recorded.

## Optional check on my laptop

Open the fork in Claude Code, start a new session and paste test 3 from `venture/skills/business-or-personal/TESTS.md`. It should say it is using the `business-or-personal` skill and ask what the Rs 5,000 was for.

## Gilsdorf round (Claude's end-of-step check, 2026-12-09)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8.5 | Every test routes correctly after the fixes (round 2 in both `TESTS.md`); each rule has a source; my partner approved the method and changed rule 5. Loses points: he hasn't read the written text, rules 1, 5, 6 and 7 have no real example yet, and the tests ran in subagents, not in Claude Code on my laptop. |
| Safety and privacy | 9.5 | Roles only; test inputs come from the already-anonymized step 1 interview or are labelled synthetic; the debrief skill refuses notes with personal details; the expert skill never records without the owner's yes and is marked draft until an accountant signs. |
| Clarity | 9 | Both skills under 50 lines, rules in checking order, misses and fixes written up with before-and-after. |

Still open: my partner's yes on the written text; real, anonymized inputs for `business-or-personal`; a test in Claude Code on my laptop.

## Practice questions

**Score: 8 of 11.** Wrong: Q2 (Domain 4), Q3 (Domain 4), Q4 (Domain 4). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


Not taken. I chose to skip the practice questions for now.

## Key words, in my own words

- **Skill:** A folder with reusable steps that Claude loads only when match.
- **Description:** The one line Claude reads to decide to act.
- **Progressive disclosure:** Claude reads meta tags first and uploads all files only when needed.
- **Expert skill:** An expert's skill, written with examples and sources.
- **Trust decision:** Before installing someone's skill I recheck because it can not be useful for me.

## What I would do differently

If I did this step again, I would think as a shopkeeper first for the real problems first.

## Reflection

- **What I learned:** I learned that a skill turns an expert's judgment into something Claude can reuse, or that the description decides when a skill loads.
- **What was hard and how I got past it:** It was hard getting my partner's rules in details.
- **What I will learn next on my own:** Next I'll learn how to get the rules signed by an accountant, or how to test a skill with real shop messages.
