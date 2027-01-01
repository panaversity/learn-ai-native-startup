# Step 38: generative UI

**Done when:** a person asks a question no fixed screen answers, and gets a screen of approved parts where every value was read by our server for them, with the same answer in text.

**Status:** built and tested here. **Not measured with a model, and not seen in Claude or ChatGPT:** both need staging, and the first a key.

## What was done

- Four approved parts: a comparison, a trend, a status board, a list to do. There were five until the founder took out the single figure on 2027-01-01 (`product/docs/parts.md`).
- `show_dashboard` takes one to four on a screen. What each shows comes from fixed lists. There is no field for a value, a title or a shop.
- The server reads every value, with the role of the tool behind it. It uses the same sums as `ask_books`.
- A click opens the review screen or asks how a running close stands, as an ordinary tool call. There is a way back.
- `evals/intents.jsonl`: twenty intents, three without a screen, added to step 34's Promptfoo set. Code compares the parts. The release gate wants 17 of 20.

## Tests

- `test/dashboard/`: 10. `test/screens/overview.browser.ts`: 6, in a real browser: keyboard, focus, names, a phone 320 pixels wide, HTML in a record.
- Three parts broken on purpose. Two were caught at once: the role behind money, and the limit on months. **One wasn't:** a list that asked for the wrong role. No test looked at an owner asking for the accountant's list. One does now.
- `overview-test-window.png` and `overview-phone-test-window.png` are from **our own test window** with a made-up shop. They are not Claude or ChatGPT.

**The intent score: 19 of 20,** with 17 needed: `npm run eval:intents`, on a free model, judging its first choice only. The recording is in `evals/intents.recorded.json`, and CI scores it again. The whole way through the connector, with Claude, hasn't been measured.

**First real run, 2027-01-01, by the founder with `gemini-3.5-flash-lite`: 3 of 20.** 17 are needed.

- In 11 of the 17 misses the model took `show_dashboard`, and nearly always the right things to show, but made up the part's name, such as `where_money_goes`. Our schema said each name with `const`, and this model didn't keep to it. Each is now a list of one (`enum`), with a test for every tool.
- In six it took other tools: `ask_books` for suppliers, for income and for a partner's page, and `list_open_questions` for an overview. Their descriptions overlap with the overview's. What to change is the founder's choice: `show_dashboard` first, for several questions at once, and one change at a time.
- **Second run, the same day: 15 of 20.** All eleven made-up names are gone. The overview for several questions at once repaired one of its three (`catch-up`); `monday` and `missing-bills` still took two or three tools. Then the founder's second change, to `ask_books`, for `supplier`, `sources` and `partner`.
- **Third run, the same day: 15 of 20 again,** with the same five misses. The change to `ask_books` repaired nothing, so it was taken back. It could also have hurt step 21's request "Which supplier did I pay the most", where `ask_books` is right.
- **Why words added to one tool didn't help: two of our tools contradicted each other.** `get_close_status` said "use it first for any question like…", and then sent the model on to `list_open_questions`. The overview said not to call a tool for each. Now `get_close_status` says that it is for that question alone. This is aimed at `monday` and `missing-bills`. The requests and the bar of 17 haven't changed.
- **Before the fourth run the founder asked for the rest at once,** so it measures two changes together. The same contradiction was in `ask_books`: its first sentence offered answers "by category or supplier", and my added line at the end said the opposite. Now it is for one answer in a sentence, and breakdowns are named in the overview's first sentence. This is aimed at `supplier`, `sources` and `partner`.
- One request of step 34, "Give me November's costs by category", expected `ask_books` from the time before the overview. It contradicted the twenty here, so it now expects the overview. No model had been scored on it.
- **Fourth run, the same day: 19 of 20. It passes.** The one miss is `partner`: the overview, with the costs and without the income. The descriptions were changed while looking at these twenty, so this score is a little kind to us. Fresh requests, in the words of real shopkeepers, must confirm it.
- **Step 21's eval, run again on the same descriptions: 71 of 75,** with 69 needed and 69 before. So the overview took nothing that belongs to another tool, but for one of three tries on `questions-1`. `none-2` still fails three of three.
- Our server refused every made-up name, so no wrong screen was shown.

**Step 21's recording was out of date,** because `show_dashboard` changed, so both evals ran again: 71 of 75, in `evals/tool-selection.recorded.json`

## What surprised us

- Two suppliers' months side by side needed the ones that are gone too. The first idea left out a cost that only October had.
- The screen says "not known" for a month without books. A chart wants to draw zero there, and zero would be a lie.

## Tenant isolation

- The layout has no field for a shop. A company in the input is refused.
- A test with two shops: neither the owner nor the accountant of one gets a figure, a name or a month's state from the other.
- A viewer doesn't get profit or cash while the shop has an account hidden from them.

## Grades, by the AI, for its own work

| Area | Grade | Evidence |
| --- | --- | --- |
| The server fills in every value | 9 | No field for one, and tests |
| Usable by everyone | 7 | Keyboard, names, phone. No real screen reader was used |
| The right parts | 3 | Guessed from no customer |
| The model chooses well | 0 | Not measured |

## Open, and only the founder can do it

- [x] **Chosen first, in my own words,** on 2027-01-01, in the decision log: the bills that are missing, the payments that wait for my answer, and how far the month is
- [x] Compared with `parts.md`: my three need `to_do` and `status_board`. I kept the comparison and the trend, and took out `figure`. Two of my questions are in `evals/intents.jsonl`, in place of two guessed ones
- [x] The talk, cut to four questions: no forecasts, udhaar later, several shops on our own page, and the trend goes first if nobody opens it. In the decision log
- [ ] Before the first pilot: count which parts are shown. Without it, nobody can say whether the trend is opened
- [x] `npm run eval:choices` with my free key, four runs of the intents on 2027-01-01: 3, 15, 15 and 19 of 20
- [ ] A key and staging, then `npm run eval:connector` and `npm run gate:connector`. Write the score here
- [ ] Rows 12 and 13 of `product/docs/client-matrix.md` in Claude and ChatGPT: `claude.png`, `chatgpt.png`, and `text.png` with screens off
- [ ] After the first pilot: replace the guessed questions with real ones
- [x] The eleven practice questions, without AI: 9 / 11 on 2027-01-01, as the founder reports. Domains of misses: 4, 4 (both 4.9). To read again: Key concepts, and Build it with Claude Code
- [ ] What you would do differently

Practice: 9 of 11

## Reflection

- What I learned:
- What was hard and how I got past it:
- What I will learn next on my own:
