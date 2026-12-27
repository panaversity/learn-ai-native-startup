-- The ledger's own tables, the ones the native-neon port reads and writes.
-- Forced row-level security on every table, least privilege for ledger_worker,
-- and no deletes.

create table if not exists accounts (
  company_id text not null,
  code text not null,
  name text not null,
  primary key (company_id, code)
);

create table if not exists transactions (
  company_id text not null,
  id text not null,
  date date not null,
  description text not null,
  amount_minor bigint not null,
  currency text not null,
  primary key (company_id, id)
);

create table if not exists entries (
  company_id text not null,
  id uuid not null default gen_random_uuid(),
  date date not null,
  description text not null,
  amount_minor bigint not null,
  currency text not null,
  category text not null,
  idempotency_key text not null,
  primary key (company_id, id),
  unique (company_id, idempotency_key, date, description, amount_minor)
);

create table if not exists documents (
  company_id text not null,
  id text not null,
  sha256 text not null,
  primary key (company_id, id)
);

create table if not exists periods (
  company_id text not null,
  period text not null,
  closed boolean not null default false,
  primary key (company_id, period)
);

alter table accounts enable row level security;
alter table accounts force row level security;
alter table transactions enable row level security;
alter table transactions force row level security;
alter table entries enable row level security;
alter table entries force row level security;
alter table documents enable row level security;
alter table documents force row level security;
alter table periods enable row level security;
alter table periods force row level security;

drop policy if exists accounts_company on accounts;
create policy accounts_company on accounts
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));
drop policy if exists transactions_company on transactions;
create policy transactions_company on transactions
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));
drop policy if exists entries_company on entries;
create policy entries_company on entries
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));
drop policy if exists documents_company on documents;
create policy documents_company on documents
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));
drop policy if exists periods_company on periods;
create policy periods_company on periods
  using (company_id = current_setting('app.company_id', true))
  with check (company_id = current_setting('app.company_id', true));

grant select on accounts, transactions to ledger_worker;
grant select, insert on entries to ledger_worker;
grant update (description) on entries to ledger_worker;
grant select, insert on documents to ledger_worker;
grant select, insert on periods to ledger_worker;
grant update (closed) on periods to ledger_worker;

-- Neon's scoped read_write auto-grants full DML on new tables: take it back.
revoke insert, update, delete on accounts, transactions from ledger_worker;
revoke update, delete on entries from ledger_worker;
grant update (description) on entries to ledger_worker;
revoke update, delete on documents from ledger_worker;
revoke update, delete on periods from ledger_worker;
grant update (closed) on periods to ledger_worker;
