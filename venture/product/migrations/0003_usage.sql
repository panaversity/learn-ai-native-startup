-- Stage 25: usage rows, one per model call, joined by one correlation id per job.
-- Run as the OWNER on the main branch. The Worker connects as ledger_worker.

create table if not exists usage (
  id text primary key,
  company_id text not null,
  job_id text not null,
  kind text not null check (kind in ('categorize', 'close', 'answer', 'review', 'screen')),
  model text not null,
  tokens_in integer not null default 0 check (tokens_in >= 0),
  tokens_out integer not null default 0 check (tokens_out >= 0),
  cost_micro_usd bigint not null default 0 check (cost_micro_usd >= 0),
  review_minutes numeric(10, 2) not null default 0 check (review_minutes >= 0),
  outcome text not null check (outcome in ('accepted', 'corrected', 'pending')),
  at timestamptz not null default now()
);

alter table usage enable row level security;
alter table usage force row level security;

drop policy if exists usage_company on usage;
create policy usage_company on usage
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

grant select, insert on usage to ledger_worker;
create index if not exists usage_company_job on usage (company_id, job_id);
create index if not exists usage_company_at on usage (company_id, at);
