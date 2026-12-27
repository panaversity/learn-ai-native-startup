# Restore drill: production's backup to a Neon branch

Template, drafted with my AI (21 Dec 2026). **Not run yet.** Fill the last section only after you run it,
and never write a result you did not see.

## Why

A backup you have never restored may not work. This drill restores production's history at a point in
time to a **new Neon branch**, checks it, and deletes it. Production is never overwritten.

## What this proves, and what it does not

- **Proves:** the production branch's history at `<TIMESTAMP>` can be read; the schema, the row-level
  security and the rows are there; one company's month matches.
- **Does not prove:** a real disaster recovery (this is a branch, not production), R2 receipts (object
  storage is not in the database timeline), or that Better Auth data in `neon_auth` works after a restore
  (it is restored with the branch, but this drill does not sign anyone in).

## Before you start

- Neon project id: `<PROJECT_ID>` (in the vault; never write it in a tracked file if it is a secret).
- Production branch name: `<PRODUCTION_BRANCH>` (the project's default branch).
- The point in time: `<TIMESTAMP>`, RFC 3339, for example `2026-12-20T10:00:00Z`. It must be inside the
  project's history window and should be "yesterday, same hour".
- `psql`, and the Neon CLI signed in (`neon auth`; confirm with `neon --help`). Older installs call the
  CLI `neonctl`; the branch commands are the same.
- The owner connection string for production: `$env:DATABASE_URL` (bash: `$DATABASE_URL`), from the vault.
- **Never run `neon branches restore` against production for a drill.** The drill creates a new branch
  from history; production is untouched.

## 0. Confirm the project and its branches first

```bash
neon projects list
neon branches list --project-id <PROJECT_ID>
```

Write down the production branch's id and the current time. If the project or branch is not the one you
mean, stop.

## 1. Pin the point in time

Choose `<TIMESTAMP>` (yesterday, same hour, UTC) and write it down before creating anything. A branch
created from "now" is a copy, not a restore drill.

## 2. Create the drill branch from production's history

```bash
neon branches create --project-id <PROJECT_ID> --name restore-drill-<YYYY-MM-DD> --parent "<TIMESTAMP>"
```

The Neon CLI accepts a timestamp as `--parent` (its docs: "Create an instant restore branch by
specifying the `--parent` option with a timestamp"). If your CLI wants the branch named too, use
`--parent "<PRODUCTION_BRANCH>@<TIMESTAMP>"`. Check `neon branches create --help` before running, and never
drop the timestamp.

## 3. Get the drill branch's connection string

```bash
neon connection-string restore-drill-<YYYY-MM-DD> --project-id <PROJECT_ID>
# PowerShell: $env:RESTORE_URL = 'postgresql://...'
# bash:       export RESTORE_URL='postgresql://...'
```

It stays in the terminal session, never in a tracked file.

## 4. Check the schema and the rows

Production has moved on since `<TIMESTAMP>`, so compare only rows that existed then (`at <`,
`recorded_at <`, `claimed_at <`). The counts in the two columns must be equal.

Schema:

```bash
psql "$RESTORE_URL" -c "select count(*) from information_schema.tables where table_schema = 'public';"
psql "$DATABASE_URL" -c "select count(*) from information_schema.tables where table_schema = 'public';"
psql "$RESTORE_URL" -c "select relname, relrowsecurity, relforcerowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by relname;"
```

Every product table must still show `relrowsecurity = true` and `relforcerowsecurity = true`.

Row counts:

```bash
psql "$RESTORE_URL" -c "select count(*) as calls, sum(cost_micro_usd) as micro_usd from usage where at < '<TIMESTAMP>';"
psql "$DATABASE_URL" -c "select count(*) as calls, sum(cost_micro_usd) as micro_usd from usage where at < '<TIMESTAMP>';"

psql "$RESTORE_URL" -c "select count(*) from case_records where recorded_at::timestamptz < '<TIMESTAMP>';"
psql "$DATABASE_URL" -c "select count(*) from case_records where recorded_at::timestamptz < '<TIMESTAMP>';"

psql "$RESTORE_URL" -c "select count(*) from approvals where claimed_at < '<TIMESTAMP>';"
psql "$DATABASE_URL" -c "select count(*) from approvals where claimed_at < '<TIMESTAMP>';"

psql "$RESTORE_URL" -c "select count(*) from memberships;"
psql "$DATABASE_URL" -c "select count(*) from memberships;"
# memberships has no time column: the drill branch can be smaller than production if someone signed up
# after <TIMESTAMP>. It must never be larger.
```

One company's month (use a company id from the vault or a made-up test company):

```bash
psql "$RESTORE_URL" -c "select count(*) as calls, sum(cost_micro_usd) as micro_usd, min(at) as first, max(at) as last from usage where company_id = '<COMPANY_ID>' and at >= '<MONTH_START>' and at < '<MONTH_END>';"
psql "$DATABASE_URL" -c "select count(*) as calls, sum(cost_micro_usd) as micro_usd, min(at) as first, max(at) as last from usage where company_id = '<COMPANY_ID>' and at >= '<MONTH_START>' and at < '<MONTH_END>';"
```

## 5. Clean up

```bash
neon branches delete restore-drill-<YYYY-MM-DD> --project-id <PROJECT_ID>
```

Keep the branch until the record below is written and checked.

## TO BE FILLED BY THE FOUNDER AFTER RUNNING IT

> Never write a result here you did not see. Replace each `<>` with what the commands printed.

- Date and time run: <>
- Who ran it: <>
- Point in time restored from: <>
- Drill branch name and id: <>
- Time to create the branch: <>
- Tables: <> on the branch, <> on production; RLS on <> of <> tables
- `usage` before the point: branch <> rows / <> micro-USD, production <> / <>
- `case_records`: branch <> vs production <>
- `approvals`: branch <> vs production <>
- One company's month (`<COMPANY_ID>`, `<MONTH>`): branch <> calls / <> micro-USD, production <> / <>
- What differed, and why: <>
- What I would fix before trusting a real restore: <>
- Branch deleted afterwards: <>
