# Step 24: Security review before any user (notes)

**Defence 3 video:** https://youtu.be/tsFiCZ6uUFk (founder, 16 Dec 2026)

**Done when:** "maine pehle user se pehle security review kiya: 15 khatre dhoondhe, jo zaroori the theek kiye, baaqi likh kar accept kiye, aur phone kho jane wala khatra 14 Jan ko dobara dekhungi."
*(founder, 13 Dec 2026; the co-founder's suggested line, which she accepted: "22 theek, 23 theek, 24 theek")*

> Prepared 13 December 2026 by the co-founder. No real user and no real data yet.

## What is ready

- **`venture/docs/security-review.md`:**
  - section 1, the threat model, drafted with questions for the founder;
  - section 2, the co-founder's first pass: 15 findings with file, severity, how each could be exploited and a fix, each waiting for her "fix" or "accept";
  - section 3, the Promptfoo red-team config, drafted but not run;
  - section 4, waiting for a person's review.
- **`npm audit`:** 0 vulnerabilities in what is deployed (`--omit=dev`). There are 3 in dev-only test tools (F14).
- **Hidden-instruction tests** already exist for the doors that read text: a customer name holding instructions in the MCP connector (step 21) and in the review screen (step 22), shown as data with nothing approved. The WhatsApp door gives text only to the owner's own conversation, where nothing posts without "haan".
- **Drafts of `venture/docs/privacy-notice.md` and `venture/docs/pilot-terms.md`**, each with the line that a lawyer should read them, and the founder's ❓ items.
- **One real gap found while drafting (F11):** the product keeps the owner's messages in the conversation store, and the AI provider sees them. `data-permission.md` said otherwise, so the promise in the permission request needs correcting before it is sent.

## Pending (needs the founder)

- Answer the threat-model question, and mark each finding "fix" or "accept" (with a reason and a date to revisit). The co-founder then writes a failing test and fixes each one marked "fix".
- A staging deploy (her yes), then the red-team run.
- Her own line-by-line pass (README step 5).
- A person's review (section 4).
- **The Defence 3 video**, which only she can record.

## Reflection

*(founder, 13 Dec 2026, word for word; her lines follow the ideas the co-founder offered)*

- What I learned: "ye seekha k hamla karne wale ki tarah sochna, aur yeh chunna ke kaunsa khatra accept karna hai aur kaunsa theek."
- What was hard and how I got past it: "masla ye aya kaunsa khatra accept karna hai yeh chunna, ai ki help se fix kia"
- What I will learn next on my own: "Aage ye sekhna hai k red-team test khud chalana"

## Practice questions

**Score: 8 of 11.** Wrong: Q1 (Domain 5), Q2 (Domain 5), Q4 (Domain 5). Answered by the founder (she states: herself, without AI, by hand from the evening of 14 Dec, and she read the keys afterwards). A second answer set, sent after an earlier self-marked list that didn't match the steps. Marked by script against the README keys on 15 Dec 2026. Not verified: the pattern is unusually uniform (41 of 51 steps at exactly 8; misses mostly in questions 1 to 4). See `venture/docs/practice-scores.md`.


*(Answered by me without AI, before opening the answers.)*

- Date:
- Score: __ / 10
- Domains of the ones I missed:
