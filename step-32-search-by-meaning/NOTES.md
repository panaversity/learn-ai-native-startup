# Step 32: Search by Meaning — Notes

**Done when:** a question in other words finds the right passage with its document and lines, a question the papers don't answer gets exactly that answer, and the nearest passage of another shop is never found.

**Status on 2026-12-25:** built and tested on this computer. Not run on Workers AI or on Neon, and not tried in Claude or ChatGPT: that needs staging.

## What was done

- **The question set first:** `venture/product/evals/retrieval/questions.jsonl`, 31 questions over the papers of two made-up shops. Six aren't answered by anybody's papers, and four only by the other shop's. **The AI wrote it. The step asks the founder to.**
- **Reading:** a shop adds a text on `/documents`. A Workflow cuts it, hides names, and turns each passage into numbers. The same text twice is one document.
- **Searching:** `search_documents`, for the worker and the connector. By meaning, and codes such as SUP-4471 as they are written. If the embedder or the privacy filter is down, by words only, inside our own database.
- **Our expert's rules:** `npm run knowledge` takes only what `ksor build` admitted. There are none yet. If a rule and the shop's own paper both speak, the worker is told not to choose.

## The scores

With the numbers of the real model, bge-m3, in a smaller copy on this computer. CI searches with the recording.

| | Score | Target, set by the AI |
| --- | --- | --- |
| Finds the right passage among the first three | 20 of 21 | 90% |
| Stays silent where the papers don't answer | 8 of 10 | 80% |

The three mistakes, at a closeness of 0.50:

- "I lost the slip. Can I still claim it?" finds the wrong passage. The right one stands at 0.47.
- "How much for a hotel night?" finds the rule on meals on a trip, at 0.57. It is near, and no answer.
- "How big is the deposit for furniture?" finds the rule on buying things for the shop, at 0.54.

At 0.55 the two wrong answers would be one, and four or five right ones would be lost. The model is also told that a passage may not answer the question. The number was chosen on the same questions it is measured with, so expect less from new ones.

**What surprised us:** an index over the vectors would make the search wrong, not only faster. It looks at all shops' passages first, and the wall takes them away after, so ours could be missed. One shop has a few hundred passages, so all are compared.

**What it costs:** bge-m3 costs [about $0.012 for a million tokens](https://developers.cloudflare.com/workers-ai/platform/pricing/), read through a web search. Fifty documents of ten pages are perhaps 300,000 tokens, so less than half a cent. A guess, for step 36.

## Known gaps

- **Only plain text.** No PDF, Word or photo.
- The free demo has no embedder, and searches by words.
- The two search faces weren't tried by a real model: the tool's own eval needs a key.
- The lessons and Neon's page weren't read: those sites can't be opened from the AI's computer.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| Walls | 9 | The other shop's nearest passage is tested, by meaning and by code |
| Finding | 7 | A real model's numbers, on questions the AI wrote |
| Staying silent | 6 | Two of ten get a near passage |
| In Claude and ChatGPT | 0 | Not tried |

## Open, and only the founder can do it

- [ ] **Write or correct the question set**, then run `npm run record:retrieval`
- [ ] **Set the two targets and the closeness:** would an accountant rather have more silence or more answers?
- [ ] After staging: three questions in Claude and ChatGPT, and `claude.png` and `chatgpt.png` in this folder
- [ ] Record the numbers again with Workers AI
- [ ] The ten practice questions, without AI: score and missed domains
- [ ] What you would do differently

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
