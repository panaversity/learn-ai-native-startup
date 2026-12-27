-- Step 39: skills over MCP.
-- shared_skills: the firm's method, the same for every company, read-only to the
--   worker (the publish job and the expert's approval run as owner).
-- company_skills: one customer's own rules, tenant key company_id, forced RLS.
-- skill_connection_policies: who may connect the connector, decided by the owner.
-- Run as the OWNER on the dev branch. The Worker connects as ledger_worker.

create table if not exists shared_skills (
  skill_id text not null,
  version int not null,
  name text not null,
  description text not null,
  body text not null,
  status text not null check (status in ('draft', 'approved')),
  approved_by text,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  source_ksor_document text,
  source_ksor_version text,
  primary key (skill_id, version)
);

create table if not exists company_skills (
  company_id text not null,
  skill_id text not null,
  version int not null,
  name text not null,
  description text not null,
  body text not null,
  status text not null check (status in ('draft', 'approved')),
  approved_by text,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  source_ksor_document text,
  source_ksor_version text,
  primary key (company_id, skill_id, version)
);

create table if not exists skill_connection_policies (
  company_id text primary key,
  allowed_roles text[] not null default '{owner}',
  allowed_user_ids text[] not null default '{}'
);

alter table company_skills enable row level security;
alter table company_skills force row level security;
alter table skill_connection_policies enable row level security;
alter table skill_connection_policies force row level security;

drop policy if exists company_skills_company on company_skills;
create policy company_skills_company on company_skills
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

drop policy if exists skill_connection_policies_company on skill_connection_policies;
create policy skill_connection_policies_company on skill_connection_policies
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

grant select on shared_skills to ledger_worker;
grant select, insert, delete on company_skills to ledger_worker;
grant update (status, approved_by, approved_at) on company_skills to ledger_worker;
grant select, insert, update, delete on skill_connection_policies to ledger_worker;

-- Neon's scoped read_write role auto-grants full DML on every new table (the same
-- guard as 0004 and 0007): take back what was not intended.
revoke update, delete, truncate, references, trigger on shared_skills from ledger_worker;
revoke insert, delete, truncate, references, trigger on shared_skills from ledger_worker;
revoke update, truncate, references, trigger on company_skills from ledger_worker;
revoke truncate, references, trigger on skill_connection_policies from ledger_worker;
-- The revokes clear column grants too: give the intended ones back.
grant update (status, approved_by, approved_at) on company_skills to ledger_worker;
