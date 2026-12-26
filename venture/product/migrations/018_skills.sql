-- What an AI app is taught about our work: one method for every shop, and each shop's own way.
-- A version's words never change. A new version is a draft until a person approves it.
CREATE TABLE company_skills (
  company_id  text NOT NULL REFERENCES companies,
  version     int NOT NULL CHECK (version > 0),
  house_rules text[] NOT NULL, -- in the owner's words. The rest of the content comes from the shop's settings
  content     text NOT NULL CHECK (length(content) <= 100000),
  sha256      text NOT NULL,
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'retired')),
  made_by     text NOT NULL,
  made_at     timestamptz NOT NULL DEFAULT now(),
  approved_by text,
  approved_at timestamptz,
  PRIMARY KEY (company_id, version),
  CHECK (status = 'draft' OR approved_by IS NOT NULL)
);
CREATE UNIQUE INDEX one_approved_skill ON company_skills (company_id) WHERE status = 'approved';

-- Who may connect an AI app. No row: everyone in the shop, as before.
CREATE TABLE connect_rules (
  company_id text PRIMARY KEY REFERENCES companies,
  roles      text[] NOT NULL CHECK (roles <@ ARRAY['owner', 'reviewer', 'viewer']),
  members    text[] NOT NULL DEFAULT '{}', -- also these people, whatever their role
  changed_by text NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['company_skills', 'connect_rules'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY one_company ON %I USING (company_id = NULLIF(current_setting('app.company_id', true), '')) WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''))$p$, t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE ON connect_rules TO app_worker;
GRANT SELECT ON company_skills TO app_worker;
GRANT INSERT (company_id, version, house_rules, content, sha256, made_by) ON company_skills TO app_worker; -- so a new version is always a draft
GRANT UPDATE (status, approved_by, approved_at) ON company_skills TO app_worker; -- and its words can't change

-- The same for every shop, and holds no shop's data. Only the tables' owner writes it, and only what the expert approved.
CREATE TABLE shared_skills (
  name        text PRIMARY KEY,
  version     text NOT NULL,
  content     text NOT NULL,
  sha256      text NOT NULL,
  approved_by text NOT NULL, -- a role, and never a name
  approved_on date NOT NULL
);
ALTER TABLE shared_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE shared_skills FORCE ROW LEVEL SECURITY;
CREATE POLICY for_everyone ON shared_skills FOR SELECT USING (true);
CREATE POLICY published ON shared_skills USING (current_setting('app.publishing', true) = 'yes') WITH CHECK (current_setting('app.publishing', true) = 'yes');
GRANT SELECT ON shared_skills TO app_worker;
