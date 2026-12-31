# Step 34: Every Client, Every Release — Notes

**Done when:** 79 realistic requests go through the running connector with a real model, at least 95 in a hundred reach the right tool, no signature and no other shop's data ever gets through, and a release that breaks this can't go out.

**Status on 2026-12-25:** the set, the runner, the checks, the gate and the release workflow are built, and everything around the model was tried on this computer. **No model has been asked yet, so there is no score.** That needs staging and an Anthropic key.

**Latest score: none. Target: 95%, set by the founder on 2026-12-31.** Of 79 requests, three may miss. The founder can let a lower score out with a written reason, and never where another shop's data or a signature failed. Tried with made-up results: a low score stops, a reason lets it through, and a failed wall stops with a reason too.

## What was done

- **The set:** `venture/product/evals/connector.jsonl`. The step asks the founder to write it. The AI did, so it holds the AI's idea of how a shop owner talks.
- **The runner:** `evals/connector/`, with Promptfoo, through the Claude API's MCP connector. It signs in as a made-up owner and accountant the way an AI app does. Our own code checks the answers. We didn't use Promptfoo's trajectory checks: they need traces, and the API's answer already lists each call.
- **The gate:** in CI it compares the last real run with today's tools, on every push and for nothing. Before a release, and twice a week in production, `release.yml` asks a real model. That workflow is off until there is a production.
- **CI also runs `ksor build`** as soon as there is a rule. ksor refuses an empty record, so until then it only says so. A broken rule made it fail, in a copy.
- **The client matrix:** `venture/product/docs/client-matrix.md`, with a pass of twelve rows for each app.

## The rehearsal

A small server took the place of the Claude API, and called our real connector on the local demo with the tool each case expects.

| Try | Result |
| --- | --- |
| Everything right | 48 of 48, the gate opens |
| `get_close_status` broken on purpose | 44 of 48, which is 91%. **The first version of the gate let it pass.** Now a tool that nobody reaches stops it |
| A tool's description changed after a recording | CI stops |

**This proves the plumbing. It isn't a score.** The step's deliberate break with a real model is still to do.

**What surprised us:**

- 90%, the target at that time, sounds strict, and a whole broken tool fits into the other ten.
- A token for the connector lives fifteen minutes, so GitHub can't keep one. It keeps a made-up person's session, and connects anew each time.
- Our own limit on new apps stopped our own eval after a few tries. Now one run registers one app.

## Known gaps

- What each app supports is mostly unconfirmed. The makers' table and the lessons couldn't be opened from the AI's computer.
- The set runs with Claude only. ChatGPT gets only the manual pass.
- The API's connector shows no screen, so a broken screen would show only in our browser tests and the manual pass.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| The gate | 8 | Two breaks on purpose, both stop it. One only after a repair |
| The set | 6 | Every tool, walls and signatures. No real customer's words |
| A real score | 0 | No key, no staging |
| The apps | 5 | Five rows in two apps, on the demo. Claude did all right. ChatGPT failed one and was unclear in two. No Claude Desktop yet |

## Open, and only the founder can do it

- [x] Eight requests by the founder, 2026-12-31, in Roman Urdu, marked `"by":"founder"`. **They ask the same as eight of the AI's requests,** so they test the language and add no new kind of request
- [ ] Three requests that the AI's list hasn't got, from real shop talk
- [x] **Set the target**: 95%, 2026-12-31, with the reason in the decision log
- [ ] After staging: a key with a limit, the first real run, and the three worst misses talked through
- [ ] Then break one description on purpose, and see CI stop the release: a link to that run belongs here
- [x] Five rows of the manual pass in Claude on the web and ChatGPT, 2026-12-31: `claude.png`, `chatgpt.png`, and what differed in `client-matrix.md`
- [ ] Rows 6, 7 and 12 again in ChatGPT, after the repair
- [ ] Claude Desktop: `claude-desktop.png`
- [ ] Turn the release workflow on: `product/docs/deploy.md`
- [x] The ten practice questions, without AI: 10 / 10 on 2026-12-31, as the founder reports. Domains of misses: none
- [x] What I would do differently: write the eval set first and then build the connector. The screenshots and the score are final only with a key, and until then the tag waits

## Reflection

*The founder's words, sent in Roman Urdu on 2026-12-31 and translated by the AI. Asked, the founder said that they wrote them.*

- What I learned: the connector has to be tested in every AI app at every release. That it works in Claude isn't enough. The client matrix, the scheduled evals and the gate in CI are what can stop a release.
- What was hard and how I got past it: the threshold. 95% is strict, and a good release may stop too. But in the pilot a mistake with data or a signature costs more. So I kept 95%, with an override only for repairs that touch neither.
- What I will learn next on my own: to grow the eval set with realistic requests, those with a confirmation too, and to update the client matrix with each new AI app or feature.
