-- Step 33: the audit log and the retention policy.
-- Run as the OWNER on the dev branch; the Worker connects as ledger_worker.
-- Applied on the Neon dev branch on 21 Dec 2026 (see step-33 NOTES.md).
--
-- audit_log is beside the DSoR door's records (door_decisions, door_intents,
-- door_evidence, door_approvals in 0004), never a second copy of them: an
-- approval entry points at the intent and evidence the door already wrote.
-- It holds what the door does not see: sign-ins, role changes, exports,
-- deletions and administrator actions, with who, company, what and when.
--
-- Append-only: the worker gets select and insert only, and a trigger refuses
-- update and delete even for the table's owner. Readable by the company's owner
-- only: the select policy checks the reader against Better Auth's member table
-- (the same authority the tenant module reads), with the reader's id set
-- transaction-locally as app.user_id by src/compliance/audit.ts.

create table if not exists audit_log (
  id text primary key,
  company_id text not null,
  -- A user id, or service:<name> for a scheduled job.
  actor text not null,
  action text not null check (action in ('sign_in', 'role_change', 'approval', 'export', 'deletion', 'admin_action')),
  target_type text,
  target_id text,
  summary text not null,
  -- For an approval: the door's evidence row, so the two records stay one trail.
  door_evidence_id text,
  at timestamptz not null
);

create index if not exists audit_log_company_at on audit_log (company_id, at);

alter table audit_log enable row level security;
alter table audit_log force row level security;

-- Writing: only into the company set on the transaction.
drop policy if exists audit_log_insert on audit_log;
create policy audit_log_insert on audit_log for insert
  with check (company_id = current_setting('app.company_id', true));

-- Reading: the same company, and only a person who is its owner in Better Auth.
-- current_setting('app.user_id', true) is null unless the reader set it, so an
-- unset id reads nothing rather than everything.
drop policy if exists audit_log_owner_read on audit_log;
create policy audit_log_owner_read on audit_log for select
  using (
    company_id = current_setting('app.company_id', true)
    and exists (
      select 1 from member m
      where m."organizationId" = audit_log.company_id
        and m."userId" = current_setting('app.user_id', true)
        and m.role = 'owner'
    )
  );

grant select, insert on audit_log to ledger_worker;
-- Neon's scoped read_write role auto-grants full DML on every new table:
-- take back everything the log must never allow.
revoke update, delete, truncate, references, trigger on audit_log from ledger_worker;

create or replace function audit_log_immutable() returns trigger
language plpgsql
as $$
begin
  raise exception 'the audit log is append-only';
end;
$$;

drop trigger if exists audit_log_append_only on audit_log;
create trigger audit_log_append_only before update or delete on audit_log
  for each row execute function audit_log_immutable();

-- The retention policy, per data class: how long each kind is kept and why.
-- Not customer data and not tenant-scoped, so no row-level security: it is our
-- policy, readable by the worker, writable only by the owner.
create table if not exists retention_policies (
  data_class text primary key check (data_class in ('audit_log', 'usage', 'placeholder_mapping', 'conversation')),
  keep_days integer not null check (keep_days > 0),
  reason text not null,
  -- 'proposal' until the founder decides: the scheduled job skips a proposal.
  decided_by text not null check (decided_by in ('founder', 'proposal')),
  updated_at timestamptz not null default now()
);

grant select on retention_policies to ledger_worker;
revoke insert, update, delete, truncate, references, trigger on retention_policies from ledger_worker;

-- Proposals only (from docs/deletion.md), visibly not decisions: the founder
-- changes keep_days and decided_by to 'founder' in the console or a later
-- migration. The job deletes nothing for a class still marked proposal.
insert into retention_policies (data_class, keep_days, reason, decided_by) values
  ('audit_log', 2555, 'Proposal: the books'' audit trail, kept with the books (7 years). The audit log is append-only; any deletion needs the owner and a legal review.', 'proposal'),
  ('usage', 365, 'Proposal: 12 months, then aggregated without identity (docs/stores.md).', 'proposal'),
  ('placeholder_mapping', 30, 'Proposal: only until the code that restores from it has run (docs/personal-data-flows.md leaves the period to the founder).', 'proposal'),
  ('conversation', 30, 'Proposal: support and disputes, then gone (docs/deletion.md).', 'proposal')
on conflict (data_class) do nothing;
