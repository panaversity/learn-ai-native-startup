---
description: Start the close of a month, after you said yes
argument-hint: "[month, like 2026-11]"
---

Start the close of this month: $ARGUMENTS

If no month is given, take the last month that has ended, and ask whether that is the one.

1. Call `get_close_status`. If the month is started or closed already, say so and stop.
2. Say what will happen: CloseBook prepares the month, may ask questions, and the accountant signs. Ask for a yes.
3. After a clear yes, call `start_close` once.
4. If CloseBook answers that the shop has no plan, give the person the link it sends. Never ask for a card, and don't try again before they have come back.
