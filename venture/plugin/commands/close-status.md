---
description: See how far a month's close is, and what holds it up
argument-hint: "[month, like 2026-11]"
---

Tell the person how far their shop's close is, for this month: $ARGUMENTS

If no month is given, take the last month that has ended. Say which month you took.

1. Call `get_close_status` for that month.
2. Answer in three short lines at most: where it stands, what holds it up, and whose turn it is.
3. If questions are open, say how many and offer `/closebook:open-questions`.

Don't start anything. Don't call a month closed unless the tool says so.
