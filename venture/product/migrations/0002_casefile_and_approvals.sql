-- Item 1 of step 18: durable case file (SSoR) and approvals, tenant-scoped.
-- Run as the OWNER on the dev branch. The Worker connects as ledger_worker
-- (no BYPASSRLS, no DDL), like 0001.

create table if not exists case_matters (
  id text not null,
  company_id text not null,
  period text not null,
  opened_at text not null,
  -- Tenant-safe identity: an id is unique within its company, never across them.
  primary key (company_id, id)
);

create table if not exists case_records (
  seq bigint generated always as identity,
  id text not null,
  company_id text not null,
  matter_id text not null,
  kind text not null check (kind in ('episode', 'claim', 'decision')),
  text text not null,
  origin text not null check (origin in ('observed', 'confirmed', 'reported', 'inferred')),
  occurred_at text not null,
  recorded_at text not null,
  superseded_by text,
  ksor_versions text[] not null default '{}',
  read_ids text[] not null default '{}',
  idempotency_key text,
  primary key (company_id, id),
  -- The matter must belong to the same company as the record.
  foreign key (company_id, matter_id) references case_matters (company_id, id)
);

-- One record per key per company; rows without a key are never in conflict.
create unique index if not exists case_records_once
  on case_records (company_id, idempotency_key)
  where idempotency_key is not null;
create index if not exists case_records_matter on case_records (company_id, matter_id, seq);

create table if not exists approvals (
  company_id text not null,
  intent_id text not null,
  claimed_at timestamptz not null default now(),
  reviewer_user_id text,
  decision text check (decision in ('approved', 'rejected')),
  decided_at timestamptz,
  primary key (company_id, intent_id)
);

alter table case_matters enable row level security;
alter table case_matters force row level security;
alter table case_records enable row level security;
alter table case_records force row level security;
alter table approvals enable row level security;
alter table approvals force row level security;

drop policy if exists case_matters_company on case_matters;
create policy case_matters_company on case_matters
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

drop policy if exists case_records_company on case_records;
create policy case_records_company on case_records
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

drop policy if exists approvals_company on approvals;
create policy approvals_company on approvals
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

-- Least privilege: append-only records (only superseded_by can change), approvals
-- claimed by insert and decided by one conditional update. No delete anywhere.
grant select, insert on case_matters to ledger_worker;
grant select, insert on case_records to ledger_worker;
grant update (superseded_by) on case_records to ledger_worker;
grant select, insert on approvals to ledger_worker;
grant update (reviewer_user_id, decision, decided_at) on approvals to ledger_worker;

-- Finding B: the database itself refuses to change a decision once set, so a
-- bug or a stray query cannot overwrite it (the app's conditional update stays).
create or replace function approvals_decision_once() returns trigger
language plpgsql
as $$
begin
  if old.decision is not null then
    raise exception 'approval % for company % was already decided', old.intent_id, old.company_id;
  end if;
  return new;
end;
$$;

drop trigger if exists approvals_decision_once on approvals;
create trigger approvals_decision_once
  before update on approvals
  for each row execute function approvals_decision_once();
