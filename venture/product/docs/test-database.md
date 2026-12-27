# The disposable test database

How an owner prepares an isolated, throwaway PostgreSQL database for the integration
tests (RLS walls, Neon atomicity, worker grants). Never point any of this at a production
database: use a database whose name says test, and drop it when done.

## What needs it

- `test/rls.product.integration.test.ts` - the tenant wall on the product tables.
- `test/neon-atomicity.integration.test.ts` - the case-file and approval stores.
- `test/worker-grants.integration.test.ts` - needs a deployed worker URL as well.

Without the environment variables below these files **skip**, and a skipped run proves
nothing.

## 0. Confirm the target first (every step below starts here)

Every command in this file must run against an explicitly identified, disposable test
database. Never rely on ambient `PGHOST`/`PGDATABASE`/`PGUSER`.

```powershell
# The connections, written out on purpose (placeholders only, never real values):
$env:ADMIN_URL    = 'postgresql://<admin>:<password>@<host>:5432/postgres'
$env:DATABASE_URL = 'postgresql://<owner>:<password>@<host>:5432/ledger_desk_test'
```

```bash
export ADMIN_URL='postgresql://<admin>:<password>@<host>:5432/postgres'
export DATABASE_URL='postgresql://<owner>:<password>@<host>:5432/ledger_desk_test'
```

Check what the server actually is before anything destructive:

```bash
psql "$ADMIN_URL" -c "select current_database(), inet_server_addr(), version();"
```

- `current_database()` must be the database you mean (`postgres` for the admin
  connection, `ledger_desk_test` for the migrations).
- `inet_server_addr()` must be the disposable test server. Write down the address you
  expect once, and compare it every time.
- **Refuse to continue** if either cannot be confirmed - if the address is not the test
  server, or the database name does not contain `test`.

## 1. Create the database and the worker role

As a PostgreSQL administrator, and only after section 0:

```bash
createdb --host=<host> --username=<admin> ledger_desk_test

psql "$ADMIN_URL" -d ledger_desk_test -c "
  create role ledger_worker login password '<a local-only password>'
    nosuperuser nocreatedb nocreaterole noinherit;"
```

- `ledger_worker` is the application's own role: it must have **no** `BYPASSRLS`, no
  superuser, and no DDL. Do not reuse a role that has them.
- The password is local to the throwaway database. Never put it in a tracked file;
  keep it in your untracked `.env`.

## 2. Run the migrations in order, as the owner

Only after section 0 confirmed that `DATABASE_URL` is the test database:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/0001_tenant_and_rows.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/0002_casefile_and_approvals.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/0003_usage.sql
```

- The order matters: 0002 and 0003 reuse the schema privileges 0001 grants.
- 0001 seeds made-up demo rows (`memberships`, `app_rows`) - that is fine in a test
  database, and the tests use their own markers.
- On PowerShell, set the variable with `$env:DATABASE_URL = '...'` and pass it as
  `psql $env:DATABASE_URL ...`.

## 3. Privileges, in one line each

- The **owner** runs the DDL and the setup/cleanup queries; it may bypass RLS (in Neon it
  has `BYPASSRLS`), so it must never make the assertions.
- The **worker** (`ledger_worker`) gets only the table grants the migrations give it
  (select/insert, a column-limited update); row-level security, forced on every table,
  limits it to the company set with `set_config('app.company_id', ..., true)`.

## 4. Environment variables for the tests

| Variable | What it is |
| --- | --- |
| `ADMIN_URL` | The administrator connection, used only for role/database cleanup. |
| `DATABASE_URL` | The owner connection: setup and cleanup only. |
| `TEST_DATABASE_URL` | The `ledger_worker` connection: the assertions run as it, and it is the only requirement of `worker-grants.integration.test.ts`. It is the same connection string `.env.example` calls `APP_DATABASE_URL`. |

The `.env.example` names the worker connection `APP_DATABASE_URL`; the integration tests
read `TEST_DATABASE_URL`, so set that variable to the worker's connection string.

**Before running the suite with a database:** `test/worker-grants.integration.test.ts`
compares the worker's real grants with a fixed `INTENDED` map (around lines 12-16). The
migrations 0002 and 0003 add tables (`case_matters`, `case_records`, `approvals`,
`usage`), so that map must be reviewed and deliberately updated in the same change as
the migration - do not edit it casually, because an extra grant may be a real leak. Until
it is updated, the test reports the new grants and fails.

## 5. Run the tests

```bash
npx vitest run test/neon-atomicity.integration.test.ts
npx vitest run test/rls.product.integration.test.ts
npx vitest run test/worker-grants.integration.test.ts
npx vitest run            # the whole suite; the integration files run when the vars are set
```

## 6. Cleanup

- The integration tests delete their own rows by marker prefix in `afterAll`.
- Before dropping anything, re-run the section 0 check and confirm the address and database:

```bash
psql "$ADMIN_URL" -c "select current_database(), inet_server_addr();"
```

- Only if the address is the disposable test server:

```bash
dropdb --host=<host> --username=<admin> ledger_desk_test
psql "$ADMIN_URL" -c "drop role ledger_worker;"
```

- `ADMIN_URL` is explicit on purpose: an ambient `psql postgres` could reach a shared server.
- Drop the role only if no other database uses it (`drop role` fails safely if it does).
- Refuse to drop if the database name does not contain `test` or the address is not the one you wrote down in section 0.
- Known limits of the grants guard: it groups grants by table name, not schema; and it does not check membership in another role with BYPASSRLS (reachable with `SET ROLE`).

## 7. Neon route (PowerShell): a disposable branch for the skipped tests

The three integration files above also run on a **Neon branch**: it copies the dev
branch's schema and data, so no migration is needed on it. The commands are
prepared, **not run** by the AI. `neonctl` authenticates as you; nothing is stored
in this repo, and the connection string is never printed.

```powershell
# 0. Sign in and identify the project and the source branch.
npx neonctl auth
npx neonctl projects list
$ProjectId = '<your Neon project id>'
npx neonctl branches list --project-id $ProjectId

# The branch is copied from dev, NEVER from production.
$SourceBranch = 'dev'
if ($SourceBranch -match '^(production|main|primary)$') { throw "refusing: $SourceBranch looks like a production branch" }

# 1. Create the disposable branch.
$BranchName = "test-$((Get-Date).ToString('yyyyMMdd-HHmmss'))"
if ($BranchName -match 'prod') { throw 'refusing: the branch name looks like production' }
npx neonctl branches create --project-id $ProjectId --name $BranchName --parent $SourceBranch

# 2. Put the branch's two connection strings in the environment for this window only.
#    Keep the current ones so they can be restored in step 4.
$OldDatabaseUrl = $env:DATABASE_URL
$OldTestDatabaseUrl = $env:TEST_DATABASE_URL
$env:DATABASE_URL      = (npx neonctl connection-string $BranchName --project-id $ProjectId --role-name neondb_owner --database-name neondb).Trim()
$env:TEST_DATABASE_URL = (npx neonctl connection-string $BranchName --project-id $ProjectId --role-name ledger_worker --database-name neondb).Trim()

# 3. Confirm the target before running anything: the branch is not production,
#    and both URLs point at the SAME host and database (the test branch).
$branch = (npx neonctl branches get $BranchName --project-id $ProjectId --output json | ConvertFrom-Json)
if ($branch.name -match 'production') { throw 'refusing: this branch is production' }
foreach ($name in 'DATABASE_URL', 'TEST_DATABASE_URL') {
  $u = [uri](Get-Item "Env:$name").Value
  "check $name -> host=$($u.Host) db=$($u.AbsolutePath.Trim('/')) user=$($u.UserInfo.Split(':')[0])"
}
$ownerHost = ([uri]$env:DATABASE_URL).Host
$workerHost = ([uri]$env:TEST_DATABASE_URL).Host
if ($ownerHost -ne $workerHost) { throw 'refusing: the owner and the worker are not on the same branch' }
# Also confirm the branch's endpoint host appears in the URLs (the field name is
# checked with: npx neonctl branches get $BranchName --project-id $ProjectId --output json)
if ($ownerHost -notlike "*$($branch.endpoints[0].host)*" -and $ownerHost -notmatch $branch.id) { throw 'refusing: the URL does not belong to the test branch' }

# 4. Run the tests that skip without TEST_DATABASE_URL, then restore and delete.
cd venture\product
npx vitest run test/rls.product.integration.test.ts test/neon-atomicity.integration.test.ts test/worker-grants.integration.test.ts
cd ..
$env:DATABASE_URL = $OldDatabaseUrl
$env:TEST_DATABASE_URL = $OldTestDatabaseUrl
npx neonctl branches delete $BranchName --project-id $ProjectId
```

- The first two tests read `DATABASE_URL` (owner: setup and cleanup) **and**
  `TEST_DATABASE_URL` (worker: the assertions); the grants guard reads the worker
  one. Point both at the same branch, as above.
- If `neonctl` reports a different JSON shape, read it with
  `npx neonctl branches get $BranchName --project-id $ProjectId --output json`
  and adjust the endpoint check - do not skip the production check.
- The branch is disposable: deleting it deletes everything written on it.

