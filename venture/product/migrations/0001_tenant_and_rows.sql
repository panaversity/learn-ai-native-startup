-- Stage 4: the product's tenant tables.
-- Run as the OWNER on the main branch of the ledger-desk project.
-- The Worker connects as ledger_worker, which has no BYPASSRLS and no DDL.

create table if not exists memberships (
  company_id text not null,
  user_id text not null,
  role text not null check (role in ('owner', 'reviewer', 'viewer')),
  primary key (company_id, user_id)
);

create table if not exists app_rows (
  id bigint generated always as identity primary key,
  company_id text not null,
  body text not null
);

alter table memberships enable row level security;
alter table memberships force row level security;
alter table app_rows enable row level security;
alter table app_rows force row level security;

drop policy if exists memberships_company on memberships;
create policy memberships_company on memberships
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

drop policy if exists app_rows_company on app_rows;
create policy app_rows_company on app_rows
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

-- Only what the Worker needs: read the membership, read and write its rows.
grant usage on schema public to ledger_worker;
grant select on memberships to ledger_worker;
grant select, insert, update, delete on app_rows to ledger_worker;

-- Neon's scoped read_write access also grants writes on tables the owner owns.
-- memberships is read-only for the Worker, so take the writes back.
revoke insert, update, delete on memberships from ledger_worker;

-- Made-up demo data. The owner seeds it (it bypasses the policies).
insert into memberships (company_id, user_id, role) values
  ('company-a', 'user-a-owner', 'owner'),
  ('company-a', 'user-a-viewer', 'viewer'),
  ('company-b', 'user-b-owner', 'owner'),
  ('company-b', 'user-b-viewer', 'viewer')
on conflict (company_id, user_id) do nothing;

insert into app_rows (company_id, body)
select * from (values ('company-a', 'A row one'), ('company-a', 'A row two'), ('company-b', 'B row one')) as seed(company_id, body)
where not exists (select 1 from app_rows);
