-- The governed door's own record in Neon: decisions, intents, evidence,
-- idempotency keys and the approval marks the door keeps. Append-only except an
-- idempotency key moving from pending to done. Forced row-level security, and the
-- worker may never update or delete a decision, an intent or an evidence row.

create table if not exists door_decisions (
  id text primary key,
  company_id text not null,
  user_id text not null,
  action text not null,
  outcome text not null check (outcome in ('allowed', 'refused')),
  code text,
  ksor_versions text[] not null default '{}',
  at timestamptz not null
);

create table if not exists door_intents (
  id text primary key,
  company_id text not null,
  action text not null,
  key text not null,
  at timestamptz not null
);

create table if not exists door_evidence (
  id text primary key,
  company_id text not null,
  intent_id text,
  summary text not null,
  at timestamptz not null
);

create table if not exists door_idempotency (
  company_id text not null,
  key text not null,
  state text not null check (state in ('pending', 'done')),
  result jsonb,
  evidence_id text,
  primary key (company_id, key)
);

create table if not exists door_approvals (
  company_id text not null,
  intent_id text not null,
  approved_by text not null,
  primary key (company_id, intent_id)
);

alter table door_decisions enable row level security;
alter table door_decisions force row level security;
alter table door_intents enable row level security;
alter table door_intents force row level security;
alter table door_evidence enable row level security;
alter table door_evidence force row level security;
alter table door_idempotency enable row level security;
alter table door_idempotency force row level security;
alter table door_approvals enable row level security;
alter table door_approvals force row level security;

drop policy if exists door_decisions_company on door_decisions;
create policy door_decisions_company on door_decisions
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

drop policy if exists door_intents_company on door_intents;
create policy door_intents_company on door_intents
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

drop policy if exists door_evidence_company on door_evidence;
create policy door_evidence_company on door_evidence
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

drop policy if exists door_idempotency_company on door_idempotency;
create policy door_idempotency_company on door_idempotency
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

drop policy if exists door_approvals_company on door_approvals;
create policy door_approvals_company on door_approvals
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

-- Least privilege: append-only for decisions, intents, evidence and approvals.
-- An idempotency key is inserted pending and updated once, to done.
grant select, insert on door_decisions to ledger_worker;
grant select, insert on door_intents to ledger_worker;
grant select, insert on door_evidence to ledger_worker;
grant select, insert on door_approvals to ledger_worker;
grant select, insert, update on door_idempotency to ledger_worker;

-- Neon's scoped read_write role auto-grants full DML on every new table.
-- Take back everything the migrations did not intend (a table-level revoke
-- leaves the column-level grants 0002 gave).
revoke insert, update, delete on memberships from ledger_worker;
revoke update, delete on case_matters, case_records, approvals, usage from ledger_worker;
revoke update, delete on door_decisions, door_intents, door_evidence, door_approvals from ledger_worker;
revoke delete on door_idempotency from ledger_worker;

-- The revokes above also cleared these column grants, so give them back exactly.
grant update (superseded_by) on case_records to ledger_worker;
grant update (reviewer_user_id, decision, decided_at) on approvals to ledger_worker;

-- The database refuses to change a decision, an intent or an evidence row, even
-- for a bug in the app: only insert is granted, and this guards the owner too.
create or replace function door_record_immutable() returns trigger
language plpgsql
as $$
begin
  raise exception 'door records are append-only';
end;
$$;

drop trigger if exists door_decisions_immutable on door_decisions;
create trigger door_decisions_immutable before update or delete on door_decisions
  for each row execute function door_record_immutable();
drop trigger if exists door_intents_immutable on door_intents;
create trigger door_intents_immutable before update or delete on door_intents
  for each row execute function door_record_immutable();
drop trigger if exists door_evidence_immutable on door_evidence;
create trigger door_evidence_immutable before update or delete on door_evidence
  for each row execute function door_record_immutable();
