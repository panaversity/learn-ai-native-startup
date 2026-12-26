-- A larger customer signs its people in with its own identity provider, and tries us in a sandbox first.

-- Made by Better Auth's SSO plugin from src/auth.ts, like the tables in 003.
CREATE TABLE auth."ssoProvider" (
  "id" text not null primary key,
  "issuer" text not null,
  "oidcConfig" text, -- holds the provider's client secret, as the library keeps it: docs/sso.md
  "samlConfig" text,
  "userId" text not null references auth."user" ("id") on delete cascade,
  "providerId" text not null unique,
  "organizationId" text,
  "domain" text not null,
  "domainVerified" boolean
);
-- Ours, and stricter than the library: each belongs to one company, goes with it, and a company has one.
ALTER TABLE auth."ssoProvider" ALTER COLUMN "organizationId" SET NOT NULL,
  ADD CONSTRAINT one_company FOREIGN KEY ("organizationId") REFERENCES auth."organization" ("id") ON DELETE CASCADE,
  ADD CONSTRAINT one_each UNIQUE ("organizationId"),
  ADD CONSTRAINT plain_domain CHECK ("domain" ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$');
-- A proven domain leads to one company. A name alone proves nothing, so two may claim it until one has shown it.
CREATE UNIQUE INDEX one_domain ON auth."ssoProvider" ("domain") WHERE "domainVerified";
GRANT SELECT, INSERT, UPDATE, DELETE ON auth."ssoProvider" TO app_auth;

CREATE FUNCTION auth.log_sso() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW."domainVerified" AND (TG_OP = 'INSERT' OR NOT COALESCE(OLD."domainVerified", false)) THEN PERFORM note_access(NEW."organizationId", '', 'sso_on', '', NEW."domain");
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER log_sso AFTER INSERT OR UPDATE ON auth."ssoProvider" FOR EACH ROW EXECUTE FUNCTION auth.log_sso();
-- Before, so that it is written while the company is still there.
CREATE FUNCTION auth.log_sso_off() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM auth."organization" WHERE id = OLD."organizationId") THEN PERFORM note_access(OLD."organizationId", '', 'sso_off', '', OLD."domain"); END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER log_sso_off BEFORE DELETE ON auth."ssoProvider" FOR EACH ROW EXECUTE FUNCTION auth.log_sso_off();

-- The sandbox: a shop with made-up data that starts again each night. Only the tables' owner marks one, and a real shop can't be.
ALTER TABLE companies ADD COLUMN sandbox boolean NOT NULL DEFAULT false;
ALTER TABLE companies ADD CONSTRAINT never_both CHECK (NOT (sandbox AND counted));

-- Empties the shop that is signed in, if it is a sandbox, and fills it again. Its people, their access and its settings stay.
CREATE FUNCTION reset_sandbox(p jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c text := NULLIF(current_setting('app.company_id', true), ''); t text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM companies WHERE company_id = c AND sandbox) THEN RAISE EXCEPTION 'This is no sandbox'; END IF;
  FOREACH t IN ARRAY ARRAY['outside_claims', 'releases', 'memory', 'candidates', 'dreams', 'experience', 'webhook_messages', 'files', 'placeholders', 'passages', 'documents', 'feedback', 'usage',
    'member_events', 'case_records', 'jobs', 'matters', 'events_out', 'events_in', 'receipts', 'entries', 'postings', 'open_documents', 'bank_lines', 'statements', 'accounts', 'audit', 'proposals',
    'outbox', 'questions', 'steps', 'assignments'] LOOP
    EXECUTE format('DELETE FROM %I WHERE company_id = $1', t) USING c;
  END LOOP;
  INSERT INTO accounts (company_id, code, name, kind) SELECT c, x.code, x.name, x.kind FROM jsonb_to_recordset(p->'accounts') x(code text, name text, kind text);
  INSERT INTO statements (company_id, period, opening, closing, currency) SELECT c, x.period, x.opening, x.closing, co.currency FROM jsonb_to_recordset(p->'statements') x(period text, opening numeric, closing numeric), companies co WHERE co.company_id = c;
  INSERT INTO open_documents (company_id, document_id, number, kind, open_amount, currency, expected_date, account)
    SELECT c, x.number, x.number, x.kind, x.amount, co.currency, x.expected, x.account FROM jsonb_to_recordset(p->'documents') x(number text, kind text, amount numeric, expected date, account text), companies co WHERE co.company_id = c;
  INSERT INTO bank_lines (company_id, bank_id, period, date, amount, currency, direction, reference)
    SELECT c, x.id, x.period, x.date, x.amount, co.currency, x.direction, x.reference FROM jsonb_to_recordset(p->'lines') x(id text, period text, date date, amount numeric, direction text, reference text), companies co WHERE co.company_id = c;
END $$;
REVOKE ALL ON FUNCTION reset_sandbox(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION reset_sandbox(jsonb) TO app_worker;
