-- The customer door: people, companies and roles, messages that leave, and linked phone numbers.

-- Sign-in ---------------------------------------------------------------------
-- Made by Better Auth from src/auth.ts, and moved to a schema of its own. A test checks that they still agree.
-- These tables span companies: a person can belong to several, and isn't in one until signed in.
-- So their wall is a separate database role, which can't read the books, and the app can't read them.

CREATE SCHEMA auth;
CREATE ROLE app_auth LOGIN NOSUPERUSER NOBYPASSRLS; -- its password is set by hand, outside Git
ALTER ROLE app_auth SET search_path = auth;

CREATE TABLE auth."user" (
  "id" text not null primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" boolean not null,
  "image" text,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz default CURRENT_TIMESTAMP not null
);

CREATE TABLE auth."session" (
  "id" text not null primary key,
  "expiresAt" timestamptz not null,
  "token" text not null unique,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references auth."user" ("id") on delete cascade,
  "activeOrganizationId" text
);

CREATE TABLE auth."account" (
  "id" text not null primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references auth."user" ("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz not null
);

CREATE TABLE auth."verification" (
  "id" text not null primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz default CURRENT_TIMESTAMP not null
);

CREATE TABLE auth."organization" (
  "id" text not null primary key,
  "name" text not null,
  "slug" text not null unique,
  "logo" text,
  "createdAt" timestamptz not null,
  "metadata" text,
  "currency" text not null
);

CREATE TABLE auth."member" (
  "id" text not null primary key,
  "organizationId" text not null references auth."organization" ("id") on delete cascade,
  "userId" text not null references auth."user" ("id") on delete cascade,
  "role" text not null,
  "createdAt" timestamptz not null
);

CREATE TABLE auth."invitation" (
  "id" text not null primary key,
  "organizationId" text not null references auth."organization" ("id") on delete cascade,
  "email" text not null,
  "role" text,
  "status" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "inviterId" text not null references auth."user" ("id") on delete cascade
);

CREATE TABLE auth."rateLimit" (
  "id" text not null primary key,
  "key" text not null unique,
  "count" integer not null,
  "lastRequest" bigint not null
);

CREATE INDEX "session_userId_idx" ON auth."session" ("userId");
CREATE INDEX "account_userId_idx" ON auth."account" ("userId");
CREATE INDEX "verification_identifier_idx" ON auth."verification" ("identifier");
CREATE INDEX "member_organizationId_idx" ON auth."member" ("organizationId");
CREATE INDEX "member_userId_idx" ON auth."member" ("userId");
CREATE INDEX "invitation_organizationId_idx" ON auth."invitation" ("organizationId");
CREATE INDEX "invitation_email_idx" ON auth."invitation" ("email");
CREATE UNIQUE INDEX member_once ON auth."member" ("organizationId", "userId");

GRANT USAGE ON SCHEMA auth TO app_auth;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA auth TO app_auth;

-- Our own copy of who belongs where, which the door and the policies read.
-- It changes in the same transaction as the original, so a removed member is out at once.

ALTER TABLE members ADD COLUMN email text;

CREATE FUNCTION auth.copy_company() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM set_config('app.company_id', NEW.id, true);
  INSERT INTO companies (company_id, name, currency) VALUES (NEW.id, NEW.name, NEW.currency)
    ON CONFLICT (company_id) DO UPDATE SET name = EXCLUDED.name;
  -- Only the accounts the code itself uses. The accountant adds the rest.
  INSERT INTO accounts (company_id, code, name, kind) VALUES
    (NEW.id, 'bank', 'Bank', 'bank'), (NEW.id, 'cash', 'Cash', 'cash'), (NEW.id, 'owner', 'Owner''s money', 'owner'),
    (NEW.id, 'in-transit', 'Paid, not yet on the bank statement', 'other'), (NEW.id, 'unsorted', 'Not sorted yet', 'other')
    ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;
CREATE TRIGGER copy_company AFTER INSERT OR UPDATE ON auth."organization" FOR EACH ROW EXECUTE FUNCTION auth.copy_company();

CREATE FUNCTION auth.copy_member() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM set_config('app.company_id', OLD."organizationId", true);
    UPDATE members SET active = false WHERE member_id = OLD."userId";
  END IF;
  IF TG_OP <> 'DELETE' THEN
    PERFORM set_config('app.company_id', NEW."organizationId", true);
    INSERT INTO members (company_id, member_id, role, email) SELECT NEW."organizationId", u.id, NEW.role, u.email FROM auth."user" u WHERE u.id = NEW."userId"
      ON CONFLICT (company_id, member_id) DO UPDATE SET role = EXCLUDED.role, email = EXCLUDED.email, active = true;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER copy_member AFTER INSERT OR UPDATE OR DELETE ON auth."member" FOR EACH ROW EXECUTE FUNCTION auth.copy_member();

-- Phone numbers ---------------------------------------------------------------
-- One number acts as one member of one company. A message arrives with only its number, so a
-- transaction may also see the one row whose number it names in app.number.

CREATE TABLE whatsapp_links (
  number        text PRIMARY KEY,
  company_id    text NOT NULL,
  member_id     text NOT NULL,
  linked_at     timestamptz NOT NULL DEFAULT now(), -- also when they agreed to get messages
  last_heard_at timestamptz NOT NULL DEFAULT now(), -- WhatsApp lets us write freely for 24 hours after this
  UNIQUE (company_id, member_id),
  FOREIGN KEY (company_id, member_id) REFERENCES members
);
CREATE TABLE whatsapp_codes (
  number     text PRIMARY KEY,
  code_hash  text NOT NULL,
  sent_at    timestamptz NOT NULL DEFAULT now(),
  tries      int NOT NULL DEFAULT 0
);
ALTER TABLE whatsapp_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_links FORCE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_codes FORCE ROW LEVEL SECURITY;
CREATE POLICY own_or_named ON whatsapp_links
  USING (company_id = NULLIF(current_setting('app.company_id', true), '') OR number = NULLIF(current_setting('app.number', true), ''))
  WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
CREATE POLICY named ON whatsapp_codes
  USING (number = NULLIF(current_setting('app.number', true), ''))
  WITH CHECK (number = NULLIF(current_setting('app.number', true), ''));
GRANT SELECT, INSERT, DELETE, UPDATE (last_heard_at) ON whatsapp_links TO app_worker;
GRANT SELECT, INSERT, DELETE, UPDATE (code_hash, sent_at, tries) ON whatsapp_codes TO app_worker;

-- A member who leaves takes their number's access with them.
CREATE FUNCTION drop_number() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM whatsapp_links WHERE company_id = NEW.company_id AND member_id = NEW.member_id;
  RETURN NULL;
END $$;
CREATE TRIGGER drop_number AFTER UPDATE ON members FOR EACH ROW WHEN (NOT NEW.active) EXECUTE FUNCTION drop_number();

-- Messages for people, now sent -------------------------------------------------

ALTER TABLE outbox
  ADD COLUMN created_at  timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN claimed_at  timestamptz, -- a sender has it; after two minutes another may try
  ADD COLUMN nudged_at   timestamptz, -- we sent a template that asks them to write to us
  ADD COLUMN sent_at     timestamptz,
  ADD COLUMN sent_by     text CHECK (sent_by IN ('whatsapp', 'email', 'nobody')),
  ADD COLUMN provider_id text; -- so a reply to this message can be matched to it
GRANT UPDATE (claimed_at, nudged_at, sent_at, sent_by, provider_id) ON outbox TO app_worker;
CREATE INDEX outbox_unsent ON outbox (company_id, created_at) WHERE sent_at IS NULL;
CREATE UNIQUE INDEX outbox_provider ON outbox (company_id, provider_id);

-- Settings --------------------------------------------------------------------

CREATE POLICY update_own ON close_schedule FOR UPDATE USING (company_id = NULLIF(current_setting('app.company_id', true), ''));
GRANT INSERT, UPDATE (member_id, close_day) ON close_schedule TO app_worker;

-- The schedule must find every company with messages left to send. This holds IDs and nothing else.
CREATE TABLE company_ids (company_id text PRIMARY KEY REFERENCES companies);
ALTER TABLE company_ids ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_ids FORCE ROW LEVEL SECURITY;
CREATE POLICY read_all ON company_ids FOR SELECT USING (true);
CREATE POLICY add_own ON company_ids FOR INSERT WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
GRANT SELECT ON company_ids TO app_worker;
CREATE FUNCTION list_company() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO company_ids VALUES (NEW.company_id) ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;
CREATE TRIGGER list_company AFTER INSERT ON companies FOR EACH ROW EXECUTE FUNCTION list_company();
