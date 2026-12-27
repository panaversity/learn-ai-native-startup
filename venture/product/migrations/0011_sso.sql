-- Step 47: single sign-on per company.
-- company_id is Better Auth's organization id (one company, one organization), as in
-- every product table. sso_providers: one company's sign-in provider (OIDC or SAML),
-- tenant key company_id, forced RLS. The issuer is the provider's identity and is
-- claimed once.
-- sso_provider_domains: the email domains the provider claims, one row per domain so
--   a unique index can refuse the same domain for a second company (an array column
--   cannot carry a unique index on its elements). The composite foreign key keeps a
--   domain row in the same company as its provider.
-- Run as the OWNER on the dev branch. The Worker connects as ledger_worker.

create table if not exists sso_providers (
  id text primary key,
  company_id text not null,
  kind text not null check (kind in ('oidc', 'saml')),
  issuer text not null,
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now(),
  -- The parent key for the domains' composite foreign key: a domain can never
  -- point at another company's provider.
  unique (company_id, id)
);

-- One issuer, one company.
create unique index if not exists sso_providers_issuer on sso_providers (issuer);
create index if not exists sso_providers_company on sso_providers (company_id);

create table if not exists sso_provider_domains (
  -- One domain, one company: the index that prevents a second claim.
  domain text primary key,
  company_id text not null,
  provider_id text not null,
  foreign key (company_id, provider_id) references sso_providers (company_id, id) on delete cascade
);

create index if not exists sso_provider_domains_company on sso_provider_domains (company_id);
create index if not exists sso_provider_domains_provider on sso_provider_domains (provider_id);

alter table sso_providers enable row level security;
alter table sso_providers force row level security;
alter table sso_provider_domains enable row level security;
alter table sso_provider_domains force row level security;

-- Tenant access: the company set on the transaction by the tenant module.
drop policy if exists sso_providers_company on sso_providers;
create policy sso_providers_company on sso_providers
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

drop policy if exists sso_provider_domains_company on sso_provider_domains;
create policy sso_provider_domains_company on sso_provider_domains
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

-- Sign-in lookup, before any company is known (the same reason Better Auth's own
-- tables are not company-scoped in 0004, but here the wall stays on): a transaction
-- may read ONLY the exact issuer or domain it presents, never a list. src/sso/
-- neon-store.ts sets these values transaction-locally; unset reads nothing.
drop policy if exists sso_providers_signin on sso_providers;
create policy sso_providers_signin on sso_providers for select
  using (
    issuer = current_setting('app.sso_issuer', true)
    or id = current_setting('app.sso_provider_id', true)
  );

drop policy if exists sso_provider_domains_signin on sso_provider_domains;
create policy sso_provider_domains_signin on sso_provider_domains for select
  using (
    domain = current_setting('app.sso_domain', true)
    or provider_id = current_setting('app.sso_provider_id', true)
  );

-- Least privilege: the worker registers a provider, reads it, and changes its
-- status. Removing a provider is the owner's job in the console, not the app's.
grant select, insert on sso_providers to ledger_worker;
grant update (status) on sso_providers to ledger_worker;
grant select, insert on sso_provider_domains to ledger_worker;

-- Neon's scoped read_write role auto-grants full DML on every new table (the same
-- guard as 0004 and 0009): take back what was not intended.
revoke update, delete, truncate, references, trigger on sso_providers from ledger_worker;
revoke update, delete, truncate, references, trigger on sso_provider_domains from ledger_worker;
-- The revokes clear column grants too: give the intended one back.
grant update (status) on sso_providers to ledger_worker;
