# The sandbox

One shop with a made-up bakery's last month, where a buyer's people can try everything. Each night it starts again. The code is `src/sandbox.ts`, and `reset_sandbox` in migration `024`.

## Set one up

1. Sign in, and add a shop with a name that says it is a sandbox.
2. As the tables' owner, mark it. Only this login can: `UPDATE companies SET sandbox = true WHERE company_id = '<its ID>'`
3. Put its ID in `SANDBOX_COMPANY` and deploy. The nightly schedule does the rest.

**Give each buyer their own people, not their own records:** everybody in the sandbox sees the same shop. Never let two buyers in at the same time, and remove the first before you invite the second: they would see each other's addresses.

## What the reset does

It stops new work there, erases conversations, drafts, running closes and files, empties the shop's records, writes last month again, and lets work go on. People, their roles, the access log, keys and settings stay.

## Why it can't empty a real shop

- The setting alone does nothing. The shop must carry the mark in the database, and our program's login can't set it.
- The database function empties only the shop that is signed in, and only with the mark.
- A shop that counts as real can't be marked: the table refuses both at once.
- The sandbox is a company like any other, so its people meet the same walls as everybody. A test compares a neighbour before and after.

**A warning in the sandbox itself:** people paste real things into test systems. Tell them not to. The reset deletes it within a day, the backups later.
