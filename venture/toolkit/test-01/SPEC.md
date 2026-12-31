daysOverdue(dueDate, today)

Inputs: two calendar dates in YYYY-MM-DD format (dueDate and today).
Returns: an integer representing how many full days today is past dueDate.
Rules:
- Compare dates by calendar day, ignoring time-of-day and time zones.
- If today is on or before dueDate, return 0.
- Otherwise, return the difference in whole days (today minus dueDate).
- Leap years are handled using standard calendar arithmetic.
Example: dueDate 2026-12-30 and today 2026-12-31 returns 1.
