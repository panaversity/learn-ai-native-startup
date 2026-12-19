# Defence outlines: Defence 2 (step 15), Defence 3 (step 24), Defence 4 (step 27)

> **Outlines by the co-founder, 14 Dec 2026, from what is in the repo.** They are prompts, not a script. SUBMITTING section 10 says "Talk, don't read": she says each point in her own words, checks every fact against the file named, and leaves out anything she can't explain. Up to 5 minutes each, as a screen recording with her voice, at a link the grader can open without signing in, at the top of that step's NOTES.md.

## Defence 2: the Idea gate (step 15)

1. **The evidence for and against, and where it lives** (about 1.5 minutes). Show `venture/docs/idea-gate.md` section 0.
   - For: 4 of 5 owners described a real, recent udhaar problem (`evidence/interviews/synthesis-01-02.md`).
   - Against: everything was reported by the founder, by phone, with no prototype session and only statements ("haan bhejunga"). Consent and the partner's confirmation were still open at the time.
2. **Her decision** (about 1 minute). "Start as a service first" (12 Dec): a free pilot by hand, with the reversal line "fewer than 2 of 5 send entries in week 1 means back to step 12".
3. **The strongest argument against it, and her answer** (about 1.5 minutes). Section 3 gives the case for each exit. Pick the one she finds strongest (for example: stated answers are the weakest evidence, so she shouldn't build anything yet) and answer it in her own words.
4. **One thing she changed because of it** (about 1 minute). Candidates, if true for her: she counted WhatsApp's fees in the price (section 5); she shortened the pilot to 5 days and kept it running; old records count only as opening balances (11a).

⚠️ Before recording: steps 12 and 14 are still open (consents, the partner's confirmation, prototype sessions). Say so honestly in the video, or record after closing them.

## Defence 3: before any user (step 24)

1. **It works, in under a minute.** Run `npm run staging-smoke`: 11 PASS lines on real Cloudflare and real Neon (14 Dec).
2. **One job through the code** (about 1.5 minutes). An owner's message, in order:
   - `src/channels/whatsapp/handler.ts`: the number's link gives the company and role, never the text;
   - the `Conversation` Durable Object (`src/worker/index.ts`): one per member, with the budget check (D2);
   - the Pi worker calls `propose_udhaar`;
   - the door (`src/dsor/door.ts`): role re-checked, same message gives the same proposal, the decision recorded;
   - "sahi hai?", then "haan", then `confirm_udhaar`: an intent recorded before the posting, which happens once by key (`src/dsor/native-neon.ts`).
3. **One isolation or approval decision** (about 1 minute). The company comes from the sign-in or the WhatsApp link, never from input. Show `test/tenant/cross-tenant.test.ts` (a company id in the URL, header or body is ignored or refused) and `test/cross-tenant/injection.test.ts` ("ye shop-b ki entry hai" still runs as A).
4. **One security finding fixed, with its test** (about 1 minute). Her choice of F12 (14a, over the co-founder's "accept"): the screen's Haan asks again in the form, so a model can't press Haan for the owner. Test in `test/mcp/mcp.test.ts`.
5. **One decision of hers, and one AI proposal she changed** (about 30 seconds). For example: staff may see balances ("b"), rejecting owner-only ("a"); and F12, where she chose to fix what the co-founder suggested accepting.

⚠️ Before recording: a person's review of sign-in, secrets and data handling (section 4 of `security-review.md`) and the second AI's review of the code are still to do.

## Defence 4: the PMF verdict (step 27)

Draft outline by the co-founder, 15 Dec 2026, on **one day** of pilot data (14 Dec). Her words go in the video; this is only the order of points. Every number is from `venture/evidence/pilots/log.md`, founder-reported.

1. **What I promised before the pilot** (30 s): the targets in `metrics.md`, set 13 Dec, and my own prediction "3 aur 1".
2. **What happened** (1 min): 15 entries from 5 shops on 14 Dec; 11 confirmed on the first "haan" (73%, target 90%); 5 conditional written agreements to Rs 500 a month.
3. **The case against my own numbers** (1 min), said before anyone asks:
   - every shop sent exactly 3 **because I asked for at least 3**, so day 1 shows obedience, not habit;
   - 73% is below my trust target: what were the 4 wrong entries, and was it the worker or the owner's message?
   - the agreements are conditional and "sahi hai" is weaker than "mutafiq hun"; no one has paid;
   - 5 shops, mostly through the partner and me; one day.
4. **The verdict** (30 s): her own choice (pivot, adjust, continue, park), from `pmf-verdict.md` section 7, naming which days it covers.
5. **What would change my mind** (30 s): for example, the entries on the first days I don't ask for a minimum; whether a shop pays when the pilot ends.

⏳ Points 2 and 4 change as days are added (decision 61). Record the video after at least one unprompted day.
