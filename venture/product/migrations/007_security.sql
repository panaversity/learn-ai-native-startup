-- Which AI apps a person lets sign for them. No row means no: connecting an app isn't enough.
CREATE TABLE app_rights (
  company_id text NOT NULL,
  member_id  text NOT NULL,
  client_id  text NOT NULL,
  allowed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, member_id, client_id),
  FOREIGN KEY (company_id, member_id) REFERENCES members
);
ALTER TABLE app_rights ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_rights FORCE ROW LEVEL SECURITY;
CREATE POLICY one_company ON app_rights
  USING (company_id = NULLIF(current_setting('app.company_id', true), ''))
  WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
GRANT SELECT, INSERT, DELETE ON app_rights TO app_worker;
