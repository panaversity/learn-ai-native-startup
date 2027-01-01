-- Step 31: what stands behind a placeholder that a model saw. Personal data itself, so it is walled, kept short, and deleted.

CREATE TABLE placeholders (
  company_id      text NOT NULL REFERENCES companies,
  conversation_id text NOT NULL,
  placeholder     text NOT NULL, -- such as [PERSON_1]
  value           text NOT NULL,
  used_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, conversation_id, placeholder),
  UNIQUE (company_id, conversation_id, value)
);
ALTER TABLE placeholders ENABLE ROW LEVEL SECURITY;
ALTER TABLE placeholders FORCE ROW LEVEL SECURITY;
CREATE POLICY one_company ON placeholders
  USING (company_id = NULLIF(current_setting('app.company_id', true), ''))
  WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
-- The one table the Worker may delete from by age.
GRANT SELECT, INSERT, DELETE, UPDATE (used_at) ON placeholders TO app_worker;
