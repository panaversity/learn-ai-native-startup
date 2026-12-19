# cloud-afternoon (step 5 toolkit)

A Worker `ledger-desk-toolkit` with three routes:

- `/hello`: proves it is deployed.
- `/count/<company>`: increments a Durable Object named `company:<company>`. The name decides whose counter it is.
- `/rows`: reads the Neon table `notes` as the company in the `x-test-company` header (**toolkit only**: from step 20 the company always comes from the signed-in user). `?company=<other>` asks for another company's rows, and row-level security still returns nothing.

Made-up shops only (`demo-kiryana-a`, `demo-kiryana-b`). No real shop or customer data.

## Run it

```powershell
npm install
npm run typecheck
# RLS tests need a real Postgres. Use a Neon dev branch (free plan) or a local Postgres:
$env:OWNER_DATABASE_URL = "<owner connection string>"      # never commit
$env:WORKER_DATABASE_URL = "<ledger_desk_worker connection string>"
npm run migrate      # creates the table, policy, worker role and two made-up shops
npm test
npm run dev          # http://localhost:8787/hello, /count/demo-kiryana-a
```

Without the two database variables, the RLS tests are skipped and say so.

Why the tests run as the owner: without `FORCE ROW LEVEL SECURITY` the table's owner sees every row, so the owner's tests fail when FORCE is removed. The worker role is a second wall: it is protected by `ENABLE` alone, and it has no `BYPASSRLS`.
