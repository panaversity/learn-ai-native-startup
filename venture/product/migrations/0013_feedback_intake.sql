-- Step 26: structured feedback intake, in a production table, not in Git.
-- One row per feedback item: company, kind, the job's correlation id and a short
-- description. No name, email, phone or other personal detail belongs in it.
-- Run as the OWNER on the main branch. The Worker connects as ledger_worker.
-- Additive and safe to re-run.

create table if not exists feedback_items (
  id text primary key,
  company_id text not null,
  kind text not null check (kind in ('bug', 'request', 'praise', 'confusion')),
  job_id text not null,
  description text not null check (char_length(description) between 1 and 500),
  at timestamptz not null default now()
);

alter table feedback_items enable row level security;
alter table feedback_items force row level security;

drop policy if exists feedback_items_company on feedback_items;
create policy feedback_items_company on feedback_items
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

grant select, insert on feedback_items to ledger_worker;
-- Neon's scoped read_write role auto-grants full DML on every new table, so take
-- back what this migration does not intend (the same guard as 0004 and 0007).
revoke update, delete, truncate, references, trigger on feedback_items from ledger_worker;
create index if not exists feedback_items_company_at on feedback_items (company_id, at);
create index if not exists feedback_items_company_job on feedback_items (company_id, job_id);
