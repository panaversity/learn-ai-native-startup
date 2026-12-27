-- Step 5 toolkit: one table, two made-up companies, the wall between them.
-- Run against your Neon dev branch with psql. NEVER real customer data here.

create table if not exists notes (
  id bigint generated always as identity primary key,
  company_id text not null,
  body text not null
);

-- Seed two made-up companies BEFORE the wall exists (the owner may write now).
insert into notes (company_id, body)
select * from (values ('acme', 'made-up note 1'), ('acme', 'made-up note 2'), ('beta', 'made-up note 1')) as seed(company_id, body)
where not exists (select 1 from notes);

-- The wall. ENABLE applies the policies; FORCE applies them to the table's owner too,
-- which matters because the Worker connects with the owner's connection string.
alter table notes enable row level security;
alter table notes force row level security;

drop policy if exists notes_company on notes;
-- USING filters what may be read; WITH CHECK filters what may be written.
-- current_setting(..., true) returns null when unset (instead of erroring),
-- and company_id = null matches nothing, so an unset company sees no rows.
create policy notes_company on notes
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

-- A worker role without BYPASSRLS. If this database's role may not create roles,
-- the notice says so and the wall still holds for the owner through FORCE.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'ledger_worker') then
    create role ledger_worker nologin nobypassrls;
  end if;
  grant usage on schema public to ledger_worker;
  grant select, insert, update, delete on notes to ledger_worker;
exception when insufficient_privilege then
  raise notice 'ledger_worker not created or granted: this role may not do that here. The FORCE policy still applies to the owner.';
end
$$;
