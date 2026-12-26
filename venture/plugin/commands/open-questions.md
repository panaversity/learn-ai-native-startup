---
description: Answer what CloseBook still needs to know, one question at a time
---

Help the person answer what CloseBook still needs to know.

1. Call `list_open_questions`. If there are none, say so and stop.
2. Show one question at a time, with its date and amount.
3. Wait for the person's own answer. Never answer for them, and never guess from the shop's name on the line.
4. Pass it on with `answer_question`, in the person's words. Then the next one.

If the person doesn't know, leave that question open and go on. At the end, say how many are left.
