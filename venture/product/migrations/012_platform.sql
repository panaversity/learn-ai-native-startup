-- The platform: which worker does a shop's work, what it used, and how a customer's own software gets in.

-- One row per worker that a shop has. What a worker is and may do is code, in src/platform/workers.ts.
CREATE TABLE workers (
  company_id text NOT NULL REFERENCES companies,
  worker     text NOT NULL,
  version    int  NOT NULL,
  status     text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'retired')),
  changed_by text, -- null: made by our code when it was first needed
  changed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, worker)
);
ALTER TABLE assignments
  ADD COLUMN worker text NOT NULL DEFAULT 'bookkeeper', ADD COLUMN worker_version int NOT NULL DEFAULT 1,
  ADD COLUMN context jsonb; -- the names of what the worker was told at the start, and what didn't fit. Never the facts
ALTER TABLE jobs ADD COLUMN worker text NOT NULL DEFAULT 'closer', ADD COLUMN worker_version int NOT NULL DEFAULT 1;
ALTER TABLE usage
  ADD COLUMN worker text, ADD COLUMN worker_version int, ADD COLUMN activity text, ADD COLUMN data_classes text, ADD COLUMN fallback_reason text;
ALTER TABLE audit ADD COLUMN contract text; -- the worker or the key that acted, beside the person it acted for

-- A key for the shop's own software. We keep a hash, so nobody can read a key here.
CREATE TABLE api_keys (
  company_id text NOT NULL REFERENCES companies,
  key_id     text NOT NULL,
  key_hash   text NOT NULL UNIQUE,
  name       text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  scopes     text[] NOT NULL CHECK (cardinality(scopes) > 0),
  made_by    text NOT NULL,
  made_at    timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  PRIMARY KEY (company_id, key_id)
);
-- An address of the customer's that we tell about a month.
CREATE TABLE webhooks (
  company_id text NOT NULL REFERENCES companies,
  webhook_id text NOT NULL,
  url        text NOT NULL,
  made_by    text NOT NULL,
  made_at    timestamptz NOT NULL DEFAULT now(),
  ended_at   timestamptz,
  ended_why  text,
  PRIMARY KEY (company_id, webhook_id)
);
CREATE TABLE webhook_messages (
  company_id  text NOT NULL,
  message_id  text NOT NULL, -- the same on every try, so the customer can ignore a second one
  webhook_id  text NOT NULL,
  body        text NOT NULL, -- exactly what is signed and sent
  tries       int NOT NULL DEFAULT 0,
  next_try_at timestamptz NOT NULL DEFAULT '-infinity',
  sent_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, message_id),
  FOREIGN KEY (company_id, webhook_id) REFERENCES webhooks
);
CREATE INDEX webhook_messages_waiting ON webhook_messages (company_id, next_try_at) WHERE sent_at IS NULL;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['workers', 'webhooks', 'webhook_messages'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY one_company ON %I USING (company_id = NULLIF(current_setting('app.company_id', true), '')) WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''))$p$, t);
  END LOOP;
END $$;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys FORCE ROW LEVEL SECURITY;
CREATE POLICY one_company ON api_keys
  USING (company_id = NULLIF(current_setting('app.company_id', true), ''))
  WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
-- A key says which shop it is for, so it is looked up before the shop is known: only the row with exactly this hash.
CREATE POLICY one_key ON api_keys FOR SELECT USING (key_hash = NULLIF(current_setting('app.key_hash', true), ''));

GRANT SELECT, INSERT ON workers, api_keys, webhooks, webhook_messages TO app_worker;
GRANT UPDATE (version, status, changed_by, changed_at) ON workers TO app_worker;
GRANT UPDATE (revoked_at) ON api_keys TO app_worker;
GRANT UPDATE (ended_at, ended_why) ON webhooks TO app_worker;
GRANT UPDATE (tries, next_try_at, sent_at) ON webhook_messages TO app_worker;
