# Prototype session checklist (step 14)

One page to carry into each of the five sessions with the month-close prop.
It follows step 14 and the consent script in `consent.md`. It records nothing
by itself: no session is complete until a real one has happened.

## Before

- [ ] Five people from the target profile are lined up (owner-managers, 1-3 outlets, a mix of 1 and 2 outlet shops)
- [ ] One person per session, about 15 minutes, at their shop or office, or on their phone
- [ ] The prop runs on the device you will hand over (`npm start` in `venture/prototype/`), on synthetic data only
- [ ] Your raw-notes folder outside the repository is ready (the encrypted folder)
- [ ] You have read your guide and consent script (`consent.md`) and the prop's README
- [ ] You have decided to stay quiet: no explaining, no pitching, no helping unless needed

## Consent (before anything else)

- [ ] Say the whole consent script, adapted but keeping every part: who you are, why you ask, how notes are kept, recording, you may stop, what happens with findings
- [ ] Recording: ask permission **separately**; record only if they say yes, otherwise take notes by hand
- [ ] They know they can stop or skip anything
- [ ] Record `consented = yes/no` in the tracker, never the person's details

## Task

- [ ] Open with exactly this sentence: **"Ye aap ke phone par aa gaya hai. Jo aap karte, wahi karein."**
- [ ] Say nothing more about the prop

> **Do not explain the prototype, pitch features, or influence participant behaviour.**
> No hints, no "try this", no defending a confusing screen.

## During session

- [ ] Start a timer
- [ ] Watch first: what they touch first, where they stop, what they type
- [ ] Stay quiet; if stuck for more than a minute, help the minimum, and write down what help and when
- [ ] Note what they wanted to do that the prop does not support
- [ ] Keep "what they said" apart from "what they did"
- [ ] Stop at the natural end, thank them

## Same-day documentation

- [ ] Write the session-up in the template below, the same day
- [ ] Raw notes stay outside the repository, in the encrypted folder
- [ ] Check it again for anything that could identify the person or their business

Rules for the write-up:

- Anonymized IDs only (`PS-01` to `PS-05`): no names, no business names, no addresses, no phone numbers.
- Short quotes only, exactly as written.
- Add nothing the person did not do or say.

## Session observation template

```
## PS-0N (anonymized)

- Role:
- Segment:
- Size band:
- Date:
- Channel: (in person / phone / other)

### Task
(the exact sentence, or what you asked them to do)

### Did (observable behaviour, no interpretation)
- 

### Hesitated or erred
- where, and what they did after

### Tried but unsupported
- what they reached for that the prop did not offer

### Said (opinions and praise, kept separate from what they did)
- 

### Help given and time before help
- helped after ___ seconds / minutes: what you told them
```

## Watch list

- Options par code ke saath naam dikhta hai ya nahi
- Total unclear lines ka count ("3 things need you" magar 4 unclear)
- "Yaad nahi" option ki kami
- Pichhle mahine ka history reference
- Code format strict hai (5100 vs 5100 - Ingredients) - owner ka behaviour kya hota hai

## After five sessions

- [ ] All five write-ups are filled in and anonymized
- [ ] The raw notes are still only in the encrypted folder, outside the repository
- [ ] Give the anonymized notes to your AI: it writes `venture/evidence/prototype-sessions.md` (patterns, behaviour apart from opinions)
- [ ] Write `solution-concept.md` v2 with at least one change that came from watching
- [ ] Gilsdorf round 2, reflection, then commit, tag `step-14-done`, push
