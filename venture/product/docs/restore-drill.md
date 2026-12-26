# Restoring a backup

## The rehearsal, 2026-12-25, by the AI

**With a local Postgres and made-up shops. Not with Neon, and not with production, which doesn't exist.** The method is the one Neon offers too: go back to one exact moment.

| Time (UTC) | What |
| --- | --- |
| before | A copy of the database, with 50 shops and one closed month each. From then on Postgres kept its log |
| 16:19:56 | Work went on: 50 new months came in. `npm run check:restore -- --take before.json` wrote down each table's row count, and one fingerprint for each shop's month |
| 16:19:58 | The mistake, on purpose: `DELETE FROM entries WHERE amount > 50`. 7,800 of 9,800 entries were gone |
| then | Into a **new** database: the copy, and the log up to 16:19:56 |

| Checked against `before.json` | Result |
| --- | --- |
| The restored database | **the same: 58 tables, 33,206 rows, 100 months.** Every table of a shop still had its forced row-level security |
| The damaged one, to see that the check sees something | not the same: `entries`, and 50 months |

It took about a second, because everything is small and on one disk. That says nothing about a real one.

## What a restore doesn't bring back

**The database goes back. The rest of us doesn't.** So after a restore:

1. **Deletions must be done again.** A shop or conversation deleted after that moment is back. Run its deletion again, from the printed records we keep outside the database: `deletion.md`.
2. **Closes that run** remember more than the database does. Stop everything first, end the ones that began after the moment, and let their owners start again.
3. **Messages** sent after that moment look unsent, and would go out twice. Look at `outbox` before starting.
4. **People who were removed** since then are back in. Look at the members, and at `access_log` in the old database.
5. **Photos and papers** in R2 aren't in this backup. They are named by their content, so an old row still finds its file unless it was deleted.
6. **Receipts for customers:** a month closed after that moment is open again. Its owner and accountant must hear it from us.

## With Neon, by the founder

*Not done. It needs the Neon project. The steps follow [Neon's pages on restoring](https://neon.com/docs/introduction/branch-restore), which the AI couldn't open from its computer. Check each button there.*

1. How far back can we go? Neon's plan decides it. Write it here: *(open)*. The free plan is short.
2. Set `OWNER_URL` to production's owner login, only in this terminal. Then `npm run check:restore -- --take before.json`. It holds counts and fingerprints, and company IDs. Don't commit it.
3. In Neon: a new branch from `production`, **at a point in time**: the one the command printed. Never restore over `production` in a drill.
4. Set `OWNER_URL` to the new branch, and run `npm run check:restore -- --compare before.json`.
5. `npm run check:walls` against it.
6. **Delete the branch the same day.** It is a full copy of real shops' books. Delete `before.json` too.

| Date | Who | Back to | Time it took | The same? |
| --- | --- | --- | --- | --- |
| *none yet* | | | | |

Do it again every three months, and after each big migration.
