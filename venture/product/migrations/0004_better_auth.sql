-- Step 20: Better Auth 1.7.31 with the organization plugin.
-- Generated from the INSTALLED package with getSchema (better-auth/db), not guessed:
-- user, session, account, verification, organization, member, invitation.
-- Run as the OWNER on the dev branch. The Worker connects as ledger_worker.
--
-- Why these tables are not under forced row-level security (a deliberate, recorded
-- choice): Better Auth's own endpoints must read and write them BEFORE any company
-- is known (sign-in, session lookup, invitation acceptance), so a policy keyed on
-- app.company_id would lock the door shut. The tenant wall still forces RLS on every
-- product table, and the tenant module still takes the company only from the
-- session's active organization. Access is least-privilege: one role, no DDL.

create table if not exists "user" (
  id text primary key,
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null default false,
  image text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table if not exists session (
  id text primary key,
  "expiresAt" timestamptz not null,
  token text not null unique,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references "user"(id) on delete cascade,
  "activeOrganizationId" text
);
create index if not exists session_user_idx on session ("userId");

create table if not exists account (
  id text primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references "user"(id) on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null
);
create index if not exists account_user on account ("userId");

create table if not exists verification (
  id text primary key,
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index if not exists verification_identifier on verification (identifier);

create table if not exists organization (
  id text primary key,
  name text not null,
  slug text not null unique,
  logo text,
  "createdAt" timestamptz not null,
  metadata text
);

create table if not exists member (
  id text primary key,
  "organizationId" text not null references organization(id) on delete cascade,
  "userId" text not null references "user"(id) on delete cascade,
  role text not null default 'member',
  "createdAt" timestamptz not null,
  -- One membership per person per company: a second row would make the role check ambiguous.
  unique ("organizationId", "userId")
);
create index if not exists member_user on member ("userId");

create table if not exists invitation (
  id text primary key,
  "organizationId" text not null references organization(id) on delete cascade,
  email text not null,
  role text,
  status text not null default 'pending',
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(),
  "inviterId" text not null references "user"(id)
);
create index if not exists invitation_email_org on invitation (email, "organizationId", status);

grant usage on schema public to ledger_worker;
grant select, insert, update, delete on "user", session, account, verification, organization, member, invitation to ledger_worker;
