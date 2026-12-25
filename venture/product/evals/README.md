# Does the model pick the right tool?

`tool-selection.jsonl` has twenty-two requests a shop owner or accountant might make: seventeen clear ones, three that need no tool, and two where more than one choice is fine. The AI wrote them. They are guesses until real customers' words replace them.

**Not run yet:** it needs an Anthropic key with credit.

1. Put the key in `.dev.vars`.
2. `npm run eval:tools`. To use another model, set `EVAL_MODEL`.

It needs 20 of 22. For each miss, change that tool's description in `src/tools/`, not the request, and write down why. A run that passes writes `tool-selection.recorded.json`. Commit it: CI then scores that recording on every push, without a key, and fails when a tool's words changed since. **There is no recording yet**, so CI only checks that the file is whole.
