-- Step 31: the placeholder mapping. It is itself personal data: the placeholder
-- is what a model saw, the value is what it stood for. Tenant key: company_id.
-- Run as the OWNER on the dev branch. The Worker connects as ledger_worker.
--
-- Retention: the scheduled job runs per company (the service identity holds the
-- company list; the database still refuses any other company's rows), deleting
-- rows older than the retention the founder recorded in personal-data-flows.md.
-- Deletion: scripts/delete-company.ts and delete-conversation.ts erase it too.

create table if not exists privacy_placeholders (
  company_id text not null,
  mapping_id text not null,
  placeholder text not null,
  value text not null,
  created_at timestamptz not null default now(),
  primary key (company_id, mapping_id, placeholder)
);

create index if not exists privacy_placeholders_created on privacy_placeholders (company_id, created_at);

alter table privacy_placeholders enable row level security;
alter table privacy_placeholders force row level security;

drop policy if exists privacy_placeholders_company on privacy_placeholders;
create policy privacy_placeholders_company on privacy_placeholders
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

-- The module saves and restores; deletion (retention, company erasure) needs delete.
grant select, insert, delete on privacy_placeholders to ledger_worker;
